import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { parse } from 'yaml'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { HEAD } from './src/lib/content'

/** Lets curriculum live in editable YAML files. With ?head, only the top of a lesson is taken. */
const yamlContent = (): Plugin => ({
  name: 'yaml-content',
  transform(src, id) {
    // Straight apostrophes inside words become typographic ones, so authors can type normally.
    if (!/\.ya?ml(\?head)?$/.test(id)) return
    const all = parse(src.replace(/(\p{L})'(?=\p{L})/gu, '$1’').replace(/(\p{L}s)'(?= )/gu, '$1’'))
    return { code: `export default ${JSON.stringify(id.endsWith('?head') ? Object.fromEntries(HEAD.map((k) => [k, all[k]])) : all)}`, map: null }
  },
})

/** Drops Greek and Cyrillic font files. Their ranges include the space, so browsers would fetch them for nothing. */
const latinFontsOnly = (): Plugin => ({
  name: 'latin-fonts-only',
  enforce: 'pre',
  transform(css, id) {
    if (id.includes('@fontsource') && id.endsWith('.css')) return { code: css.replace(/(\/\*[^*]*\*\/\s*)?@font-face\s*{[^}]*}/g, (face) => (/-(greek|cyrillic)/.test(face) ? '' : face)), map: null }
  },
})

/** Emits sw.js listing every built file, so the whole site works offline after one visit. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = [...Object.keys(bundle), ...readdirSync('public')].filter((f) => f !== 'index.html' && f !== '404.html' && !f.startsWith('_') && !f.endsWith('.map') && !f.endsWith('.woff'))
    const hash = createHash('sha256')
    for (const f of Object.values(bundle)) hash.update(f.type === 'chunk' ? f.code : f.source)
    const template = readFileSync('src/sw.template.js', 'utf8')
    hash.update(template).update(readFileSync('index.html'))
    for (const f of readdirSync('public')) hash.update(readFileSync(`public/${f}`))
    const src = template
      .replace('__VERSION__', hash.digest('hex').slice(0, 12))
      .replace('__FILES__', JSON.stringify(['./', ...files]))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: src })
  },
})

export default defineConfig({ base: './', plugins: [latinFontsOnly(), react(), yamlContent(), offline()], server: { port: 5190 }, preview: { port: 5191 } })
