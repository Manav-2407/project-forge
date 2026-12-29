import { readFileSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const virtualPrefix = String.fromCharCode(0) + 'forge-runtime:'
const reactPreviewRuntime: Plugin = {
  name: 'forge-react-preview-runtime',
  enforce: 'pre',
  resolveId(source) {
    const assets: Record<string, string> = {
      'virtual:forge-react-runtime/react': 'react/umd/react.production.min.js',
      'virtual:forge-react-runtime/jsx': 'react/umd/react-jsx-runtime.production.min.js',
      'virtual:forge-react-runtime/dom': 'react-dom/umd/react-dom.production.min.js',
    }
    const asset = assets[source]
    return asset ? virtualPrefix + asset : null
  },
  load(id) {
    if (!id.startsWith(virtualPrefix)) return null
    const relativePath = id.slice(virtualPrefix.length)
    const absolutePath = path.resolve(process.cwd(), 'node_modules', relativePath)
    return 'export default ' + JSON.stringify(readFileSync(absolutePath, 'utf8'))
  },
}

export default defineConfig({
  plugins: [reactPreviewRuntime, react()],
})
