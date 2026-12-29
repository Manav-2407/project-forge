import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: 'react/umd/react.production.min.js', replacement: path.resolve(process.cwd(), 'node_modules/react/umd/react.production.min.js') },
      { find: 'react/umd/react-jsx-runtime.production.min.js', replacement: path.resolve(process.cwd(), 'node_modules/react/umd/react-jsx-runtime.production.min.js') },
      { find: 'react-dom/umd/react-dom.production.min.js', replacement: path.resolve(process.cwd(), 'node_modules/react-dom/umd/react-dom.production.min.js') },
    ],
  },
})
