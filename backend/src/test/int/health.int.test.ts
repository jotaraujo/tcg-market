import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../../app'

describe('app', () => {
	it('GET /health responde 200 e { status: "UP" }', async () => {
		const res = await request(createApp()).get('/health')

		expect(res.status).toBe(200)
		expect(res.body).toEqual({ status: 'UP' })
	})

	it('GET /api/tcg/abc continua rejeitando id não numérico com 400', async () => {
		const res = await request(createApp()).get('/api/tcg/abc')

		expect(res.status).toBe(400)
		expect(res.body.error).toBe('ID inválido')
	})
})
