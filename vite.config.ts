import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

// App code reads the path through __thnLoc() so the single-file build can keep its route in the hash (src/demo/location.ts).
const virtualLocation = (): Plugin => ({
  name: 'thn-virtual-location',
  enforce: 'pre',
  transform(code, id) {
    const file = id.replace(/\\/g, '/').split('?')[0]
    if (!/\/src\/.*\.(tsx?|jsx?)$/.test(file) || file.includes('/src/demo/')) return
    const read = '((window as any).__thnLoc() as Location).$1'
    const out = code
      .replace(/\bwindow\.location\.(pathname|search|href)\b(?!\s*=(?!=))/g, read)
      .replace(/(?<![\w.$])location\.(pathname|search|href)\b(?!\s*=(?!=))/g, read)
      .replace(/\bwindow\.location\.assign\(/g, '(window as any).__thnAssign(')
    return out === code ? undefined : { code: out, map: null }
  },
})

// THN Solutions demo: no backend. src/demo answers every /api call with fake data.
export default defineConfig({
  plugins: [virtualLocation(), react(), tailwindcss()],
  server: { host: '127.0.0.1', port: 4220 },
})
