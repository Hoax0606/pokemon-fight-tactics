import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // 게임과 시즌 정보 사이트(/info/)는 따로 받는 두 페이지다.
  build: { rolldownOptions: { input: ['index.html', 'info/index.html'] } },
  test: { include: ['src/**/*.test.ts'] },
})
