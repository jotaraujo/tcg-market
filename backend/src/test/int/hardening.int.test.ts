import express from 'express'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app'
import { loadConfig } from '../../config/env'
import { errorHandler } from '../../http/errors'

const ALLOWED = 'http://localhost:3000'

// Config de teste: limites baixos e previsíveis; sem ler o ambiente real.
const baseConfig = {
	corsOrigins: [ALLOWED],
	rateLimitWindowMs: 60_000,
	rateLimitMax: 1000,
	rateLimitWriteMax: 1000,
}

// GET /api/tcg/abc responde 400 sem chamar API externa: serve de sonda de leitura.
const read = (app: express.Express) => request(app).get('/api/tcg/abc')
// Nenhuma rota POST existe ainda; o limiter roda antes do roteamento, então conta mesmo assim.
const write = (app: express.Express) => request(app).post('/api/probe').send({})

afterEach(() => {
	vi.restoreAllMocks()
})

describe('CORS', () => {
	it('origem permitida recebe access-control-allow-origin; outra origem não', async () => {
		const app = createApp({ config: baseConfig })

		const ok = await read(app).set('Origin', ALLOWED)
		const bad = await read(app).set('Origin', 'http://evil.example')

		expect(ok.headers['access-control-allow-origin']).toBe(ALLOWED)
		expect(bad.headers['access-control-allow-origin']).toBeUndefined()
	})
})

describe('rate limit', () => {
	it('passando o limite o /api/* responde 429 com o formato padrão de erro', async () => {
		const app = createApp({ config: { ...baseConfig, rateLimitMax: 3 } })

		const statuses = []
		for (let i = 0; i < 4; i++) statuses.push((await read(app)).status)
		const last = await read(app)

		expect(statuses.slice(0, 3)).toEqual([400, 400, 400])
		expect(statuses[3]).toBe(429)
		expect(last.body).toEqual({ error: { code: 'RATE_LIMITED', message: expect.any(String) } })
	})

	it('escrita tem limite mais baixo que leitura', async () => {
		const app = createApp({ config: { ...baseConfig, rateLimitMax: 10, rateLimitWriteMax: 2 } })

		const writes = []
		for (let i = 0; i < 3; i++) writes.push((await write(app)).status)

		expect(writes[0]).not.toBe(429)
		expect(writes[1]).not.toBe(429)
		expect(writes[2]).toBe(429)
		// A leitura continua dentro do limite dela.
		expect((await read(app)).status).not.toBe(429)
	})

	it('/health não conta no limite', async () => {
		const app = createApp({ config: { ...baseConfig, rateLimitMax: 1 } })

		for (let i = 0; i < 3; i++) {
			expect((await request(app).get('/health')).status).toBe(200)
		}
	})
})

describe('corpo e erros', () => {
	it('corpo acima de 10kb → 413 no formato padrão', async () => {
		const app = createApp({ config: baseConfig })

		const res = await request(app)
			.post('/api/probe')
			.send({ lixo: 'x'.repeat(11 * 1024) })

		expect(res.status).toBe(413)
		expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE')
	})

	it('JSON malformado → 400 INVALID_JSON', async () => {
		const app = createApp({ config: baseConfig })

		const res = await request(app)
			.post('/api/probe')
			.set('Content-Type', 'application/json')
			.send('{ não é json')

		expect(res.status).toBe(400)
		expect(res.body.error.code).toBe('INVALID_JSON')
	})

	it('erro interno → 500 sem stack nem a mensagem do erro', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const app = express()
		app.get('/boom', () => {
			throw new Error('senha do banco: hunter2')
		})
		app.use(errorHandler)

		const res = await request(app).get('/boom')

		expect(res.status).toBe(500)
		expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Erro interno.' } })
		expect(JSON.stringify(res.body)).not.toMatch(/hunter2|stack|at /)
	})
})

describe('cabeçalhos de segurança', () => {
	it('responde com os cabeçalhos do helmet', async () => {
		const res = await read(createApp({ config: baseConfig }))

		expect(res.headers['x-content-type-options']).toBe('nosniff')
		expect(res.headers['x-powered-by']).toBeUndefined()
	})
})

describe('loadConfig', () => {
	it('sem variáveis usa os padrões (CORS só em localhost:3000)', () => {
		const config = loadConfig({})

		expect(config.corsOrigins).toEqual(['http://localhost:3000'])
		expect(config.rateLimitWriteMax).toBeLessThan(config.rateLimitMax)
	})

	it('CORS_ORIGINS é lista separada por vírgula, sem espaços sobrando', () => {
		const config = loadConfig({ CORS_ORIGINS: ' https://a.com , https://b.com ,' })

		expect(config.corsOrigins).toEqual(['https://a.com', 'https://b.com'])
	})

	it('número inválido falha na partida, não vira NaN silencioso', () => {
		expect(() => loadConfig({ RATE_LIMIT_MAX: 'muito' })).toThrow(/RATE_LIMIT_MAX/)
		expect(() => loadConfig({ RATE_LIMIT_MAX: '0' })).toThrow(/RATE_LIMIT_MAX/)
	})
})
