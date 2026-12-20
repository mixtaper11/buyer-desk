import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      onwarn(warning, warn) {
        // Весь интерфейс выполняется в браузере. Граница React Server Components здесь не нужна.
        if (
          warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
          warning.message.includes('use client') &&
          warning.message.includes('lucide-react/')
        )
          return
        warn(warning)
      },
    },
  },
})
