import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// GitHub Pages는 https://<계정>.github.io/casual/ 아래에서 열리므로 빌드할 때만 경로 앞에 /casual/을 붙인다
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/casual/' : '/',
  plugins: [react()],
}))
