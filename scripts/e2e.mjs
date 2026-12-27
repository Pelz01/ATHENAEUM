// Browser tests against the built site. Parts run side by side in separate, empty profiles.
// Usage: npm run build && npm run test:e2e        (one part: node scripts/e2e.mjs offline)
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { homedir } from 'node:os'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const serve = (q, r) => {
  const p = join(process.env.DIST ?? 'dist', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
  if (!existsSync(p)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream', vary: 'Origin' }).end(readFileSync(p))
}
const server = createServer(serve).listen(0)
const base = `http://localhost:${server.address().port}/`
const root = join(homedir(), 'AppData/Local/ms-playwright')
const shell = existsSync(root) && readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const executablePath = process.env.CHROMIUM ?? (shell && join(root, shell, 'chrome-headless-shell-win64/chrome-headless-shell.exe'))
const browser = await chromium.launch({ executablePath, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
mkdirSync('test-artifacts', { recursive: true })

const ok = (c, m) => { if (!c) throw new Error(m) }
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true, ...opts })
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  page.problems = []; page.outside = []
  page.on('pageerror', (e) => page.problems.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()))
  page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) page.outside.push(r.url()) })
  await page.goto(base); await page.locator('h1').first().waitFor()
  return page
}
const to = async (page, h) => { await page.evaluate((x) => { location.hash = '/' + x }, h); await page.waitForTimeout(60) }
const clean = (page) => { ok(!page.problems.length, `errors: ${page.problems.join(' | ')}`); ok(!page.outside.length, `outside requests: ${page.outside}`) }
const btn = (page, name) => page.getByRole('button', { name, exact: true })
const words = (n, tag) => Array.from({ length: n }, (_, i) => `${tag}${i}`).join(' ')

/** Does one step the way a student would, checking that model answers stay hidden first. */
async function step(page, tag) {
  const area = page.locator('#answer')
  if (await btn(page, 'Skip this for now').count()) await area.waitFor() // an unanswered step loads its saved draft first
  if (await page.locator('#turn').count()) {
    for (let i = 0; i < 12 && await page.locator('#turn').count(); i++) {
      await page.locator('#turn').fill(`${tag} reply ${i}`)
      for (const n of ['start', 'end']) if (await page.locator(`input[name=${n}]`).count()) await page.locator(`input[name=${n}]`).nth(6).check()
      await page.locator('#turn').locator('xpath=../..').getByRole('button', { name: /^(Continue|Save the debate)$/ }).click()
      await page.waitForTimeout(40)
    }
  } else if (await page.locator('legend.prompt').count()) {
    for (let i = 0; i < 20; i++) {
      await page.getByText(`Question ${i + 1} of 20`).waitFor()
      await page.locator('.choice input').nth(i % 2).check()
      await page.locator('.scale input[aria-label="70 percent"]').check(); await page.getByRole('button', { name: /^(Next question|Finish the questions)$/ }).click()
    }
    await page.locator('#guess').fill('12'); await btn(page, 'See my result').click()
    await page.getByText('Actually right').waitFor()
  } else if (await area.count()) {
    ok(!(await page.getByRole('heading', { name: 'A model answer' }).count()), 'model answer visible before an attempt')
    ok(!(await btn(page, 'Show a model answer').count()), 'model answer offered before an attempt')
    if (await page.locator('input[name=option]').count()) await page.locator('input[name=option]').first().check()
    await area.fill(`${tag} first line\n${words(30, 'w')}`)
    if (await page.locator('input[name=confidence]').count()) await page.locator('input[name=confidence]').nth(7).check()
    await btn(page, 'Save my answer').click()
    await page.getByRole('heading', { name: 'Your answer' }).waitFor()
    if (await btn(page, 'Show a model answer').count()) { await btn(page, 'Show a model answer').click(); await page.getByRole('heading', { name: 'A model answer' }).waitFor() }
    for (const s of await page.locator('.comment select').all()) await s.selectOption('Demonstrated')
  }
}
async function lesson(page, id, compare) {
  await to(page, `lesson/${id}`)
  for (let i = 0; i < 20; i++) {
    const title = await page.locator('article h2').first().textContent()
    await step(page, `${id}-${i}`)
    if (compare && /then and now/i.test(title)) await compare(page)
    ok(!(await btn(page, 'Skip this for now').count()), `${id}: “${title}” still counts as unanswered`)
    if (process.env.SHOTS) await page.screenshot({ path: `test-artifacts/steps/${id}-${String(i).padStart(2, '0')}.png`, fullPage: true })
    const last = await btn(page, 'Finish the lesson').count()
    await page.getByRole('button', { name: /^(Continue|Finish the lesson)$/ }).last().click()
    if (last) { await page.getByRole('heading', { name: 'What to take away' }).waitFor(); return i + 1 }
    await page.waitForFunction((t) => document.querySelector('article h2')?.textContent !== t, title)
  }
  throw new Error(`${id} never finished`)
}
const ids = {
  1: ['baseline', 'familiar-word', 'counterexample', 'transfer', 'debate', 'field', 'defence'], 2: ['calibration', 'rereading', 'imo', 'trial', 'debate', 'field', 'second-reading'], 3: ['belief', 'socrates', 'opposite', 'decisions', 'three-listeners', 'field', 'final'],
}
async function backupText(page) { await to(page, 'settings'); const [d] = await Promise.all([page.waitForEvent('download'), btn(page, 'Download a backup').click()]); return readFileSync(await d.path(), 'utf8') }
const week = (n) => async () => {
  const page = await open(); let count = 0
  for (const x of ids[n]) count += await lesson(page, `m${n}-${x}`, async (p) => { const t = await p.locator('.then-now').innerText(); ok(/Then/.test(t) && /Now/.test(t) && (t.match(/first line/g) ?? []).length === 2, 'comparison is missing one side') })
  const s = JSON.parse(await backupText(page)).stores
  ok(s.progress.filter((p) => p.completedAt).length === 7, 'not all seven days finished')
  ok(s.cards.length >= 7, 'recall questions were not created')
  for (const v of ['', '/work', '/judgments', '/debates', '/record']) { await to(page, `portfolio${v}`); await page.getByRole('heading', { name: 'Portfolio' }).waitFor() }
  clean(page)
  return `7 lessons, ${count} steps, ${s.attempts.length} answers, ${s.cards.length} recall questions`
}

const parts = {
  week1: week(1), week2: week(2), week3: week(3),
  async firstDay() {
    const page = await open()
    await btn(page, 'Begin the first lesson').click()
    await page.locator('input[name=option]').first().check()
    await page.locator('#answer').fill('Unfinished thought about Ọkọ́')
    await page.waitForTimeout(500); await page.reload()
    ok((await page.locator('#answer').inputValue()) === 'Unfinished thought about Ọkọ́', 'draft lost on reload')
    ok(await page.locator('input[name=option]').first().isChecked(), 'prompt choice lost on reload')
    await btn(page, 'Save my answer').click(); await page.getByText('Choose how sure you are before saving.').waitFor()
    await page.locator('input[name=confidence]').nth(8).check(); await btn(page, 'Save my answer').click()
    await page.getByRole('button', { name: 'Write a new version' }).click()
    await page.locator('#answer').fill('A second version'); await page.locator('input[name=confidence]').nth(5).check(); await btn(page, 'Save this version').click()
    await page.getByRole('heading', { name: 'Version 2' }).waitFor(); await page.reload(); await page.getByText('A second version').waitFor()
    const t = await page.locator('main').innerText(); ok(t.includes('Unfinished thought about Ọkọ́') && t.includes('A second version'), 'original or revision missing after reload')
    await to(page, 'today'); await page.getByRole('link', { name: 'Begin' }).or(page.getByRole('link', { name: 'Continue where you stopped' })).waitFor()
    clean(page); return 'drafts survive a reload; the original stays beside its revision'
  },
  async entrance() {
    const page = await open(); await btn(page, 'Answer five questions first').click()
    for (let i = 1; i <= 5; i++) { await page.getByText(`Question ${i} of 5`).waitFor(); await page.locator('#w').fill(`baseline ${i}`); if (await page.locator('input[name=wsure]').count()) await page.locator('input[name=wsure]').nth(4).check(); await btn(page, 'Save and continue').click() }
    await btn(page, 'See all the lessons').click(); await page.getByRole('heading', { name: 'Metacognition' }).waitFor(); await to(page, 'portfolio/work')
    await page.getByText('Before the course (5)').click(); ok((await page.locator('main').innerText()).includes('baseline 5'), 'baseline answers missing')
    clean(page); return 'five opening questions saved and shown in the portfolio'
  },
  async publishing() {
    const own = createServer((q, r) => { if (!mode(q, r)) serve(q, r) }).listen(0), at = `http://localhost:${own.address().port}/`
    const html = (r) => { r.writeHead(200, { 'content-type': 'text/html' }).end(readFileSync((process.env.DIST ?? 'dist') + '/index.html')); return true }
    // 1. While publishing, the host answers a program file with a web page. Nothing may be kept.
    let mode = (q, r) => q.headers['sec-fetch-dest'] !== 'script' && /\.js$/.test(q.url) && !q.url.includes('sw.js') && html(r)
    const ctx = await browser.newContext(), page = await ctx.newPage(); page.setDefaultTimeout(8000)
    await page.goto(at); await page.locator('h1').waitFor(); await page.waitForTimeout(800)
    ok(!(await page.evaluate(async () => (await caches.keys()).length)), 'a bad set of files was kept')
    await page.reload(); await page.locator('h1').waitFor()
    // 1b. After an update the old files are gone from the host. The saved copy must still open.
    mode = () => false
    await page.reload(); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => (await caches.keys()).length > 0); await page.waitForTimeout(500)
    mode = (q, r) => /assets\//.test(q.url) && html(r)
    await page.reload(); await page.locator('h1').waitFor().catch(() => { throw new Error('blank page after the host replaced its files') })
    // 2. A browser already holding a bad file must repair itself and keep the student's work.
    mode = () => false
    await page.reload(); await page.evaluate(() => navigator.serviceWorker.ready); await page.locator('h1').waitFor()
    await btn(page, 'Begin the first lesson').click(); await page.locator('#answer').fill('kept through the repair'); await page.waitForTimeout(600)
    await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); for (const q of await c.keys()) if (q.url.endsWith('.js')) await c.put(q, new Response('<html></html>', { headers: { 'content-type': 'text/html' } })) })
    const next = readFileSync((process.env.DIST ?? 'dist') + '/sw.js', 'utf8').replace(/athenaeum-[0-9a-f]{12}/, 'athenaeum-nextversion1')
    mode = (q, r) => q.url.includes('sw.js') && (r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }).end(next), true)
    await page.reload(); await page.locator('#answer').waitFor()
    ok(await page.locator('#answer').inputValue() === 'kept through the repair', 'work lost in the repair')
    await ctx.close(); own.close(); return 'bad files are refused, and a damaged copy repairs itself with work intact'
  },
  async offline() {
    const page = await open(); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => (await caches.keys()).length > 0)
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.context().setOffline(true); await page.reload()
    await btn(page, 'Begin the first lesson').click(); await page.locator('#answer').waitFor(); await step(page, 'offline'); await page.reload()
    await page.getByText('offline first line').waitFor()
    for (const h of ['study', 'library/sources', 'practice/speak', 'portfolio', 'settings']) { await to(page, h); ok((await page.locator('h1').count()) === 1, `${h} did not open offline`) }
    ok(await page.evaluate(async () => (await document.fonts.load('700 20px "Gentium Book Plus"', 'Ọkọ́ ṣ')).every((f) => f.status === 'loaded') && document.fonts.check('700 20px "Gentium Book Plus"', 'Ọkọ́ ṣ')), 'Yoruba letters missing from the offline font')
    ok(!page.outside.length, 'outside request'); ok(!page.problems.length, page.problems.join()); return 'reloads, saves and navigates with the network off'
  },
  async quickHands() {
    const page = await open()
    await btn(page, 'Begin the first lesson').click(); await page.locator('#answer').waitFor()
    await page.getByText('The fridge').click(); await page.locator('#answer').fill('saved once only'); await page.locator('.scale input[aria-label="70 percent"]').click()
    const twice = (name) => page.evaluate((n) => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === n); b.click(); b.click() }, name)
    await twice('Save my answer'); await page.locator('.mine').first().waitFor(); await page.waitForTimeout(400)
    await to(page, 'library/notes'); await page.locator('#words').fill('First entry')
    // Save, then carry on typing at once: the new words must stay.
    await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => x.textContent === 'Save').click(); const t = document.querySelector('#words'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, 'typed at once'); t.dispatchEvent(new Event('input', { bubbles: true })) })
    await page.locator('.mine', { hasText: 'First entry' }).waitFor(); await page.waitForTimeout(400)
    ok(await page.locator('#words').inputValue() === 'typed at once', 'words typed straight after saving were lost')
    await twice('Save'); await page.locator('.mine', { hasText: 'typed at once' }).first().waitFor(); await page.waitForTimeout(400)
    const n = await page.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('athenaeum'); q.onsuccess = () => r(q.result) }); const c = (s) => new Promise((r) => { const q = d.transaction(s).objectStore(s).count(); q.onsuccess = () => r(q.result) }); const o = [await c('attempts'), await c('notes')]; d.close(); return o.join() })
    ok(n === '1,2', `a double tap saved twice (answers, notes: ${n}, expected 1,2)`)
    clean(page); return 'a double tap saves once, and typing straight after saving is kept'
  },
  async microphone() {
    const page = await open({ permissions: ['microphone'] })
    await to(page, 'practice/speak'); await page.locator('#topic').fill('A test talk'); await btn(page, 'Start preparing').click(); await btn(page, 'I’m ready').click()
    await btn(page, 'Start recording').click(); await page.waitForTimeout(2300); await btn(page, 'Stop recording').click()
    await page.getByRole('heading', { name: 'Take 1' }).waitFor()
    await page.locator('#typed').fill('A written second take'); await btn(page, 'Save the written take').click(); await page.getByRole('heading', { name: 'Take 2' }).waitFor()
    await to(page, 'library/notes'); await page.locator('#words').fill('First entry'); await btn(page, 'Save').click(); await page.getByText('First entry').waitFor()
    await page.locator('#words').fill('Second entry'); await btn(page, 'Save').click(); await btn(page, 'Connect to another entry').first().click()
    await page.locator('select[id^=t]').selectOption({ index: 1 }); await page.locator('input[id^=w]').fill('they test linking'); await btn(page, 'Save the connection').click(); await page.getByText('because they test linking').waitFor()
    const text = await backupText(page)
    const other = await open(); const plays = async (p) => { await to(p, 'portfolio/debates'); await p.getByRole('link', { name: 'A test talk' }).click(); await p.locator('audio').waitFor({ state: 'attached' }); return p.evaluate(async () => { const a = document.querySelector('audio'); const b = await (await fetch(a.src)).arrayBuffer(); const c = new AudioContext(); return (await c.decodeAudioData(b)).duration }) }
    await page.reload(); const before = await plays(page); ok(before > 1.5, `recording too short after reload: ${before}`)
    await to(other, 'settings')
    await other.locator('#restore').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(text.slice(0, -50)) }); await other.getByText('Your existing work hasn’t been touched.').waitFor()
    await other.locator('#restore').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await btn(other, 'Restore').or(btn(other, 'Restore, replacing with the backup')).first().click(); await other.getByText('Backup restored').waitFor()
    if (process.env.PROBE) console.log(await other.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('athenaeum'); q.onsuccess = () => r(q.result) }); const g = (s) => new Promise((r) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result) }); const m = await g('media'), t = await g('talks'); d.close(); return JSON.stringify({ media: m.map((x) => [x.id, x.type, x.blob?.size, Object.keys(x)]), takes: t[0].takes }) }))
    const after = await plays(other); ok(Math.abs(after - before) < 0.05, 'restored recording differs')
    await to(other, 'library/notes'); await other.getByText('because they test linking').waitFor()
    clean(page); clean(other); return `recording of ${before.toFixed(1)}s plays after a reload and after restoring in a new profile`
  },
  async microphoneDenied() {
    const page = await open(); await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')) })
    await to(page, 'lesson/m1-baseline'); await btn(page, 'Record instead').click(); await page.getByText('The microphone is blocked').waitFor()
    await step(page, 'typed'); clean(page); return 'the written path works fully'
  },
  async recall() {
    const page = await open(); await lesson(page, 'm1-familiar-word')
    await page.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('athenaeum'); q.onsuccess = () => r(q.result) }); const s = d.transaction('cards', 'readwrite').objectStore('cards'); const all = await new Promise((r) => { const q = s.getAll(); q.onsuccess = () => r(q.result) }); for (const c of all) s.put({ ...c, due: '2026-01-01' }); d.close() })
    await page.reload(); await to(page, 'practice/recall'); await page.getByText('2 left today').waitFor()
    ok(await btn(page, 'Check my answer').isDisabled(), 'answer can be checked before trying')
    await page.locator('#recall').fill('what I remember'); await btn(page, 'Check my answer').click(); await btn(page, 'Yes, ask in 3 days').click()
    await page.getByText('1 left today').waitFor(); await btn(page, 'I can’t remember').click(); await btn(page, 'Not yet, ask tomorrow').click(); await page.getByText('That’s everything for today.').waitFor()
    clean(page); return 'questions return, are answered before being shown, and are rescheduled'
  },
  async layout() {
    const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8'); let n = 0; const bad = []
    const routes = ['today', 'study', 'study/programme', 'library/notes', 'library/books', 'library/sources', 'library/editions', 'library/edition/tones', 'library/search', 'practice', 'practice/speak', 'practice/debate/taste', 'practice/recall', 'portfolio', 'portfolio/work', 'portfolio/judgments', 'portfolio/debates', 'portfolio/record', 'settings', 'lesson/m1-baseline', 'lesson/m2-calibration', 'nowhere']
    await Promise.all([[360, 'light'], [1280, 'light'], [768, 'dark']].map(async ([width, theme]) => {
      const page = await open({ viewport: { width, height: 800 } })
      await page.screenshot({ path: `test-artifacts/welcome-${width}.png`, fullPage: true })
      await btn(page, 'Begin the first lesson').click(); await page.locator('#answer').waitFor()
      await to(page, 'settings'); await page.locator('input[name=theme]').nth(theme === 'dark' ? 1 : 0).check(); if (width === 360) await page.locator('input[name=size]').nth(3).check()
      await page.evaluate(axe)
      for (const r of routes) {
        await to(page, r); await page.waitForTimeout(80); n++
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) bad.push(`${r} at ${width}: ${over}px too wide`)
        if (await page.locator('h1').count() !== 1) bad.push(`${r}: needs exactly one main heading`)
        const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((x) => `${x.id}: ${x.nodes[0].html.slice(0, 110)}`)); for (const x of v) bad.push(`${r} at ${width}: ${x}`)
        await page.screenshot({ path: `test-artifacts/${r.replaceAll('/', '-')}-${width}.png`, fullPage: true })
      }
      if (page.problems.length) bad.push(...page.problems)
    }))
    ok(!bad.length, [...new Set(bad)].join('\n      ')); return `${n} page views: nothing cut off, no accessibility violations`
  },
  async keyboard() {
    const page = await open(); await page.keyboard.press('Tab'); ok((await page.evaluate(() => document.activeElement.textContent)) === 'Skip to the page', 'no skip link')
    const reach = async (name) => { for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); if (await page.evaluate((n) => (document.activeElement.textContent || document.activeElement.id || document.activeElement.name) === n || document.activeElement.id === n || document.activeElement.name === n, name)) return } throw new Error(`cannot reach ${name} by keyboard`) }
    await reach('Begin the first lesson'); await page.keyboard.press('Enter'); await page.locator('#answer').waitFor()
    await reach('option'); await page.keyboard.press('Space'); await reach('answer'); await page.keyboard.type('typed by keyboard'); await reach('confidence'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await reach('Save my answer'); await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: 'Your answer' }).waitFor(); clean(page); return 'a first answer can be given with the keyboard alone'
  },
}
const want = process.argv.slice(2), names = Object.keys(parts).filter((k) => !want.length || want.includes(k))
let failed = 0
// Four at a time, so the computer is not overloaded and timings stay honest.
const queue = [...names]
await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = queue.shift());) { const t = Date.now(); try { console.log(`pass  ${k}: ${await parts[k]()} (${((Date.now() - t) / 1000).toFixed(1)}s)`) } catch (e) { failed++; await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p, i) => names.length === 1 && p.screenshot({ path: `test-artifacts/fail-${k}-${i}.png` }))); const seen = browser.contexts().flatMap((c) => c.pages()).flatMap((p) => p.problems ?? []); console.log(`FAIL  ${k}: ${e.message.slice(0, 2500)}${names.length === 1 ? `\n      page errors: ${seen.join(' | ') || 'none'}` : ''}`) } } }))
await browser.close(); server.close()
console.log(failed ? `${failed} of ${names.length} failed` : `All ${names.length} browser checks passed`); process.exit(failed ? 1 : 0)
