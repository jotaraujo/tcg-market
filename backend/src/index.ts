import dotenv from 'dotenv'
import { createApp } from './app'

// Carrega variáveis de ambiente (.env)
dotenv.config()

const PORT = process.env.PORT || 3001

createApp().listen(PORT, () => {
	console.log(`Servidor Proxy rodando em http://localhost:${PORT}`)
})
