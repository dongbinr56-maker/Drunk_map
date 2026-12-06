import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const { PORT = '8787' } = loadEnv(mode, '.', '')
  const proxy = { '/api': { target: 'http://127.0.0.1:' + PORT } }
  return { plugins: [react()], server: { proxy }, preview: { proxy } }
})
