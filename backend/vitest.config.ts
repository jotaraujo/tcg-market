import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		environment: 'node',
		include: ['src/**/*.int.test.ts'],
		setupFiles: ['src/test/setup.ts'],
		// Os testes compartilham um único banco: sem paralelismo entre arquivos.
		fileParallelism: false,
	},
})
