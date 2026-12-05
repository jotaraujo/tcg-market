import { config } from 'dotenv'

// Variáveis dos testes (banco local do Supabase). Ver .env.test.example.
// Se o arquivo não existir, nada acontece: testes sem banco continuam rodando.
config({ path: '.env.test', quiet: true })
