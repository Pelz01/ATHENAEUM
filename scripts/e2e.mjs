// Browser tests against the built site. Parts run side by side in separate, empty profiles.
// Usage: npm run build && npm run test:e2e        (one part: node scripts/e2e.mjs offline)
// SHOTS=1 also saves a picture of every page in test-artifacts.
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
const browser = await chromium.launch({ executablePath })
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
/** Reads or writes the library directly, the way an earlier version of the site would have left it. */
const store = (page, name, rows) => page.evaluate(async ([n, add]) => {
  const d = await new Promise((r) => { const q = indexedDB.open('athenaeum'); q.onsuccess = () => r(q.result) }), t = d.transaction(n, add ? 'readwrite' : 'readonly'), o = t.objectStore(n)
  for (const x of add ?? []) o.put(x)
  const all = await new Promise((r) => { const q = o.getAll(); q.onsuccess = () => r(q.result) })
  d.close(); return JSON.parse(JSON.stringify(all))
}, [name, rows])
const begin = async (page) => { await page.getByRole('link', { name: 'Read today’s lesson' }).click(); await page.locator('article.notes h1').waitFor() }
/** Every written course with its lesson ids in reading order, taken from the content files. */
const ids = Object.fromEntries([...readFileSync('content/programme.yaml', 'utf8').matchAll(/\{ id: ([a-z-]+), title/g)].map((m) => m[1]).filter((c) => existsSync(`content/courses/${c}`)).map((c) => {
  const at = `content/courses/${c}/notes/`, num = (s, k) => Number(s.match(new RegExp(`^${k}: (\\d+)`, 'm'))[1])
  return [c, readdirSync(at).map((f) => { const s = readFileSync(at + f, 'utf8'); return { id: f.replace('.yaml', ''), n: num(s, 'week') * 7 + num(s, 'day') } }).sort((a, b) => a.n - b.n).map((x) => x.id)]
}))
const total = Object.values(ids).flat().length
async function backupText(page) { await to(page, 'settings'); const [d] = await Promise.all([page.waitForEvent('download'), btn(page, 'Download a backup').click()]); return readFileSync(await d.path(), 'utf8') }
/** Reads a whole week in order, checking that every lesson teaches, folds its answers away and asks for nothing. */
const week = (course, n) => async () => {
  const page = await open(), list = ids[course].slice(n * 7 - 7, n * 7); let words = 0
  await to(page, `lesson/${list[0]}`)
  for (const x of list) {
    await page.waitForFunction((h) => location.hash === h, `#/lesson/${x}`); await page.locator('article.notes h1').waitFor()
    const seen = await page.evaluate(() => ({ asks: document.querySelectorAll('main :is(textarea, input, select, audio)').length, stars: /\*/.test(document.querySelector('main').innerText), words: document.querySelector('main').innerText.split(/\s+/).length, empty: [...document.querySelectorAll('figure')].filter((f) => f.getBoundingClientRect().height < 40).length }))
    ok(!seen.asks, `${x} asks for something`); ok(!seen.stars, `${x} shows a stray *`); ok(!seen.empty, `${x} has an empty drawing`); ok(x === 'm1-baseline' || seen.words > 3600, `${x} is short: ${seen.words}`); words += seen.words
    for (const d of await page.locator('.asks details').all()) { ok(!(await d.locator('.prose').isVisible()), 'an answer is open before it is asked for'); await d.locator('summary').click(); await d.locator('.prose').waitFor() }
    await page.getByRole('button', { name: /^(Next lesson|Finish the course)$/ }).click()
  }
  await page.waitForFunction((last) => !location.hash.endsWith(last), list[6])
  ok((await store(page, 'progress')).filter((p) => p.completedAt).length === 7, 'not all seven days finished')
  const cards = await store(page, 'cards'); ok(cards.length >= 14, 'questions to come back to were not created')
  clean(page); return `7 lessons, about ${words} words, ${cards.length} questions to come back to`
}
/** One second of quiet sound, as a recording an earlier version could have saved. */
const tone = (page) => page.evaluate(async () => {
  const n = 8000, v = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true)
  const d = await new Promise((r) => { const q = indexedDB.open('athenaeum'); q.onsuccess = () => r(q.result) }), t = d.transaction('media', 'readwrite')
  t.objectStore('media').put({ id: 'rec', type: 'audio/wav', seconds: 1, name: 'Recording', blob: new Blob([v], { type: 'audio/wav' }), createdAt: '2026-12-01T08:00:00.000Z' })
  await new Promise((r) => { t.oncomplete = r }); d.close()
})

/** Opens every page at one width: nothing may be cut off, and no accessibility rule broken. */
const layout = (width, theme, lessons, others = []) => async () => {
    const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8'); let n = 0; const bad = []
    const routes = [...others, ...lessons.map((x) => `lesson/${x}`)]
    const page = await open({ viewport: { width, height: 800 } })
    await to(page, 'settings'); await page.locator('input[name=theme]').nth(theme === 'dark' ? 1 : 0).check(); if (width === 360) await page.locator('input[name=size]').nth(3).check()
    await page.evaluate(axe)
    for (const r of routes) {
      await to(page, r); await page.locator(r.startsWith('lesson/') ? 'article.notes .part' : 'h1').first().waitFor(); await page.waitForTimeout(50); n++; await page.evaluate(() => document.querySelectorAll('.tree details').forEach((d) => { d.open = true }))
      const over = await page.evaluate(() => { const w = document.documentElement.scrollWidth - innerWidth, out = [...document.querySelectorAll('figure svg')].flatMap((s) => { const b = s.getBoundingClientRect(); return [...s.querySelectorAll('text')].filter((t) => { const q = t.getBoundingClientRect(); return q.left < b.left - 1 || q.right > b.right + 1 || q.bottom > b.bottom + 1 || q.top < b.top - 1 }).map((t) => t.textContent) }); return [w > 0 && `${w}px too wide`, out.length && `words cut off in a drawing: ${out}`].filter(Boolean).join(', ') }); if (over) bad.push(`${r} at ${width}: ${over}`)
      if (await page.locator('h1').count() !== 1) bad.push(`${r}: needs exactly one main heading`)
      const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((x) => `${x.id}: ${x.nodes[0].html.slice(0, 110)}`)); for (const x of v) bad.push(`${r} at ${width}: ${x}`)
      if (process.env.SHOTS) await page.screenshot({ path: `test-artifacts/${r.replaceAll('/', '-')}-${width}.png`, fullPage: true })
    }
    if (page.problems.length) bad.push(...page.problems)
    ok(!bad.length, [...new Set(bad)].join('\n      ')); return `${n} page views: nothing cut off, no accessibility violations`
}

const PAGES = ['today', 'courses', 'library', 'library/words', 'library/sources', 'library/edition/tones', 'search', 'settings', 'saved', 'nowhere']
const parts = {
  // The longest checks come first, so that the four queues finish at about the same time.
  ...Object.fromEntries([['phone', 360, 'light'], ['laptop', 1280, 'light'], ['tabletDark', 768, 'dark']].flatMap(([k, w, t]) => [[`layout-${k}-pages`, layout(w, t, [], PAGES)], ...Object.keys(ids).map((c) => [`layout-${k}-${c}`, layout(w, t, ids[c])])])),
  ...Object.fromEntries(Object.keys(ids).flatMap((c) => [1, 2, 3].map((n) => [`read-${c}-${n}`, week(c, n)]))),
  async place() {
    const page = await open(); await begin(page); await to(page, 'lesson/m1-familiar-word'); await page.locator('article.notes h1').waitFor()
    ok(!(await btn(page, 'Go back to where you stopped').count()), 'offers a place before anything was read')
    const title = await page.locator('.part h2').nth(5).textContent()
    await page.locator('.part h2').nth(5).evaluate((h) => scrollTo(0, h.getBoundingClientRect().top + scrollY - 100)); await page.waitForTimeout(900)
    await page.reload(); await btn(page, 'Go back to where you stopped').waitFor()
    ok((await page.locator('.resume').innerText()).includes(title), 'remembered the wrong section')
    await btn(page, 'Go back to where you stopped').click(); await page.waitForTimeout(200)
    const top = await page.locator('.part h2').nth(5).evaluate((h) => h.getBoundingClientRect().top); ok(top > -5 && top < 300, `landed ${top}px away`)
    await to(page, 'courses'); await page.getByText('Started', { exact: true }).first().waitFor()
    // Finishing twice as fast as possible must still count once.
    await to(page, 'lesson/m1-baseline'); await page.locator('article.notes h1').waitFor(); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Next lesson'); b.click(); b.click() })
    await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word')); ok((await store(page, 'cards')).length === 2, 'a double tap created extra questions')
    await to(page, 'today'); await page.getByRole('link', { name: 'Carry on reading' }).waitFor()
    clean(page); return 'a long lesson opens again at the section where the reader stopped'
  },
  async courses() {
    const page = await open(); await begin(page); await btn(page, 'Next lesson').click(); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word'))
    const trail = await page.locator('.trail li').allInnerTexts(); ok(trail.join('/') === 'Thinking/Metacognition/Week 1/Lesson 2', `the trail says ${trail}`)
    await page.locator('.trail a').click(); await page.getByText('1 of 21 read').waitFor(); await page.getByText('1 of 7').waitFor()
    ok((await page.locator('.tree .tree a').count()) === total, 'not every lesson is listed'); ok((await page.getByText('Coming later').count()) === 20 - Object.keys(ids).length, 'subjects that are not written should say so')
    const last = page.getByRole('link', { name: 'What you can do now' }); ok(!(await last.isVisible()), 'week 3 is open before it is needed')
    await page.locator('summary', { hasText: 'Week 3.' }).first().focus(); await page.keyboard.press('Enter'); await last.click(); await page.locator('article.notes .trail', { hasText: 'Week 3' }).waitFor()
    for (const old of ['lessons', 'subjects']) { await to(page, old); await page.locator('h1', { hasText: 'Courses' }).waitFor() }
    clean(page); return 'subjects, weeks and lessons open in turn, each lesson says where it belongs, and old addresses still work'
  },
  async again() {
    const page = await open({ viewport: { width: 360, height: 740 } }), start = () => page.getByRole('button', { name: 'Start again from day 1' })
    ok(!(await page.getByText('You started on').count()), 'shows a start date before anything was read')
    await to(page, 'settings'); await page.locator('input[name=size]').nth(3).check(); await to(page, 'today')
    await begin(page); await btn(page, 'Next lesson').click(); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word'))
    // Pretend day 1 was read long ago, and that something from the earlier version is still kept.
    await store(page, 'progress', (await store(page, 'progress')).map((p) => ({ ...p, startedAt: '2026-01-05T09:00:00.000Z' })))
    await store(page, 'drafts', [{ id: 'm2-imo/two', text: 'half a thought', mediaIds: [], hintsSeen: 0, updatedAt: '2026-01-05T09:00:00.000Z' }])
    await to(page, 'courses'); await page.reload(); await page.getByText('You started on 5 January 2026.').waitFor(); await page.getByText('Read', { exact: true }).first().waitFor()
    await start().click(); ok(await page.evaluate(() => document.activeElement.textContent.startsWith('Start again from day 1?')), 'the question is not where the keyboard is')
    await page.evaluate(readFileSync('node_modules/axe-core/axe.min.js', 'utf8'))
    const v = await page.evaluate(async () => ({ over: document.documentElement.scrollWidth - innerWidth, axe: (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((x) => x.id) })); ok(v.over <= 0 && !v.axe.length, `layout: ${JSON.stringify(v)}`)
    await page.screenshot({ path: 'test-artifacts/again-ask.png' })
    await btn(page, 'Cancel').click(); await start().waitFor(); ok((await store(page, 'progress')).length === 1, 'cancel cleared something')
    await to(page, 'today'); await start().waitFor(); await page.screenshot({ path: 'test-artifacts/again-today.png' }); await start().click(); await btn(page, 'Yes, start again').click()
    await page.getByText('Week 1, day 1.').waitFor(); await page.getByRole('link', { name: 'Read today’s lesson' }).waitFor()
    ok(!(await page.getByText('You started on').count()), 'the old start date is still shown'); ok(!(await store(page, 'progress')).length && !(await store(page, 'cards')).length, 'something was left behind'); ok((await store(page, 'drafts')).length === 1, 'old writing was lost')
    // A second person, on another device, is not affected; and reading again starts a new date and new questions.
    const other = await open(); ok(!(await other.getByText('You started on').count()), 'a new visitor sees someone else’s start')
    await begin(page); await btn(page, 'Next lesson').click(); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word')); await to(page, 'today')
    const day = await page.evaluate(() => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()))
    await page.getByText(`You started on ${day}.`).waitFor(); ok((await store(page, 'cards')).length === 2, 'questions did not come back')
    clean(page); clean(other); return 'a reader sees their own start date and can go back to day 1, with old writing kept'
  },
  async remember() {
    const page = await open(); await begin(page); await btn(page, 'Next lesson').click(); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word'))
    await to(page, 'today'); await page.locator('h1').waitFor(); ok(!(await page.getByText('Do you remember?').count()), 'asked on the same day')
    await store(page, 'cards', (await store(page, 'cards')).map((c) => ({ ...c, due: '2026-01-01' })))
    await page.reload(); await page.getByText('2 questions today').waitFor(); ok(!(await btn(page, 'I remembered').count()), 'the answer was open at once'); ok(!(await page.locator('main input, main textarea').count()), 'asks for typing')
    await btn(page, 'Show the answer').click(); await btn(page, 'I remembered').click(); await page.getByText('2 questions today').waitFor({ state: 'detached' })
    await btn(page, 'Show the answer').click(); await btn(page, 'I’d forgotten').click(); await page.getByText('Do you remember?').waitFor({ state: 'detached' })
    const log = await store(page, 'recallLog'), due = (await store(page, 'cards')).map((c) => c.due).sort(); ok(log.length === 2 && due[0] < due[1], 'the two answers were not scheduled differently')
    clean(page); return 'old questions return on the first page, and a remembered one waits longer'
  },
  async saved() {
    const page = await open(); await to(page, 'settings'); await page.locator('h1').waitFor(); ok(!(await page.getByText('Things you saved before').count()), 'offers old work when there is none')
    const t = '2026-12-01T08:00:00.000Z'
    await tone(page)
    await store(page, 'attempts', [{ id: 'old', courseId: 'metacognition', contentVersion: 1, lessonId: 'm1-baseline', stepId: 'first-answer', prompt: 'How does a fridge work?', text: 'My old answer about Ọkọ́', mediaIds: ['rec'], hintsSeen: 0, sawModel: false, createdAt: t }])
    await store(page, 'drafts', [{ id: 'm2-imo/two', text: 'half a thought', mediaIds: [], hintsSeen: 0, updatedAt: t }])
    await store(page, 'notes', [{ id: 'n', kind: 'thought', words: 'a note of mine', comment: '', source: '', place: '', links: [], createdAt: t, updatedAt: t }])
    await store(page, 'debates', [{ id: 'd', claim: 'Taste can be taught', turns: [{ ask: 'Why?', reply: 'because it grows' }], confidence: 60, final: 'where I ended', finalConfidence: 70, createdAt: t }])
    await store(page, 'quizzes', [{ id: 'q', set: 'one', guess: 12, answers: [{ qid: 'x', confidence: 90, correct: true }, { qid: 'y', confidence: 60, correct: false }], createdAt: t }])
    await store(page, 'talks', [{ id: 't', topic: 'An old talk', takes: [{ text: 'my first take', seconds: 0, mediaId: 'rec' }], reflection: '', createdAt: t, updatedAt: t }])
    const all = ['My old answer about Ọkọ́', 'half a thought', 'a note of mine', 'because it grows', 'where I ended', '75% sure on average, and got 1 of 2 right', 'my first take']
    const check = async (p) => { await p.reload(); await to(p, 'settings'); await p.getByRole('link', { name: 'Open them' }).click(); await p.locator('audio').first().waitFor({ state: 'attached' }); const seen = await p.locator('main').innerText(); for (const x of all) ok(seen.includes(x), `missing: ${x}`); return p.evaluate(async () => (await new AudioContext().decodeAudioData(await (await fetch(document.querySelector('audio').src)).arrayBuffer())).duration) }
    const before = await check(page), text = await backupText(page)
    await to(page, 'portfolio/work'); await page.getByRole('heading', { name: 'Things you saved before' }).waitFor()
    const other = await open(); await to(other, 'settings')
    await other.locator('#restore').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(text.slice(0, -50)) }); await other.getByText('Nothing here has been changed.').waitFor()
    await other.locator('#restore').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await btn(other, 'Restore').or(btn(other, 'Restore, replacing with the backup')).first().click(); await other.getByText('Backup restored').waitFor()
    const after = await check(other); ok(before > 0.9 && Math.abs(after - before) < 0.05, 'the restored recording differs')
    clean(page); clean(other); return 'everything saved in the earlier version can still be read, played, backed up and restored'
  },
  async search() {
    const page = await open(); await to(page, 'search'); const find = async (q) => { await page.locator('#q').fill(q); await page.getByRole('status').waitFor(); return page.locator('main').innerText() }
    ok(/survivorship|Turning the evidence round/i.test(await find('bombers')), 'words inside a lesson are not found'); ok(/imo/i.test(await find('imo')) , 'tone marks get in the way'); ok(/The ant on your south-west leg/.test(await find('capsized')), 'a lesson that was never opened is not searched'); ok(/Nothing found/.test(await find('zzzz')), 'no message when nothing is found')
    clean(page); return 'finds words inside the lessons, with or without tone marks'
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
    await begin(page); await btn(page, 'Next lesson').click(); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word'))
    await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); for (const q of await c.keys()) if (q.url.endsWith('.js')) await c.put(q, new Response('<html></html>', { headers: { 'content-type': 'text/html' } })) })
    const next = readFileSync((process.env.DIST ?? 'dist') + '/sw.js', 'utf8').replace(/athenaeum-[0-9a-f]{12}/, 'athenaeum-nextversion1')
    mode = (q, r) => q.url.includes('sw.js') && (r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }).end(next), true)
    await page.reload(); await page.locator('article.notes h1').waitFor()
    ok((await store(page, 'progress')).some((p) => p.completedAt), 'finished lessons were lost in the repair')
    await ctx.close(); own.close(); return 'bad files are refused, and a damaged copy repairs itself with nothing lost'
  },
  async offline() {
    const page = await open(); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => (await caches.keys()).length > 0)
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.context().setOffline(true); await page.reload()
    await begin(page); await btn(page, 'Next lesson').click(); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word')); await page.reload(); await page.locator('article.notes h1').waitFor()
    for (const h of ['courses', 'library/sources', 'search', 'settings', 'lesson/m3-final', 'lesson/li-final']) { await to(page, h); await page.locator(h.startsWith('lesson/') ? 'article.notes .part' : 'h1').first().waitFor().catch(() => { throw new Error(`${h} did not open offline`) }) }
    ok((await store(page, 'progress')).some((p) => p.completedAt), 'progress was not saved offline')
    ok(await page.evaluate(async () => (await document.fonts.load('700 20px "Gentium Book Plus"', 'Ọkọ́ ṣ')).every((f) => f.status === 'loaded') && document.fonts.check('700 20px "Gentium Book Plus"', 'Ọkọ́ ṣ')), 'Yoruba letters missing from the offline font')
    ok(!page.outside.length, 'outside request'); ok(!page.problems.length, page.problems.join()); return 'reloads, saves and navigates with the network off'
  },
  async weakConnection() {
    // The first visit stops working before a lesson has arrived: the page says so, and trying again helps.
    const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage(); page.setDefaultTimeout(8000)
    await page.route(/assets\/li-bees/, (r) => r.abort()); await page.goto(base + '#/lesson/li-bees'); await page.getByText('This lesson couldn’t be fetched.').waitFor()
    await page.unroute(/assets\/li-bees/); await btn(page, 'Try again').click(); await page.locator('article.notes .part').first().waitFor()
    await ctx.close(); return 'a lesson that cannot be fetched says so, and opens on the next try'
  },
  async update() {
    // A new version keeps the lessons it already has and fetches only what changed.
    let asked = [], changed = false; const dist = process.env.DIST ?? 'dist'
    const own = createServer((q, r) => { asked.push(q.url); if (changed && q.url.includes('sw.js')) return r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }).end(readFileSync(dist + '/sw.js', 'utf8').replace(/athenaeum-[0-9a-f]{12}/, 'athenaeum-nextversion2')); serve(q, r) }).listen(0)
    const ctx = await browser.newContext(), page = await ctx.newPage(); page.setDefaultTimeout(8000)
    await page.goto(`http://localhost:${own.address().port}/`); await page.waitForFunction(async () => (await caches.keys()).length > 0); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500)
    asked = []; changed = true; await page.reload(); await btn(page, 'Load it now').click(); await page.waitForFunction(async () => (await caches.keys()).join() === 'athenaeum-nextversion2')
    await page.locator('h1').waitFor(); const again = asked.filter((u) => u.includes('/assets/')); ok(!again.length, `fetched ${again.length} files again`)
    await ctx.setOffline(true); await page.reload(); await page.evaluate(() => { location.hash = '/lesson/st-final' }); await page.locator('article.notes .part').first().waitFor()
    await ctx.close(); own.close(); return 'an update keeps what is already saved and fetches only what is new'
  },
  async counter() {
    // At the real address, one script is fetched, and it's told nothing about which lesson is open. Nothing is counted elsewhere, and the site works without it.
    const real = 'https://athenaeum.pelz.fyi/', visit = async (answer) => {
      const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage(), asked = [], broken = []; page.setDefaultTimeout(8000)
      page.on('pageerror', (e) => broken.push(String(e))); page.on('request', (r) => r.url().includes('/_vercel/') && asked.push(r.url()))
      await page.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin + '/' !== real) return r.abort(); return u.pathname.startsWith('/_vercel/') ? answer(r) : r.fulfill({ response: await r.fetch({ url: base + u.pathname.slice(1) }) }) })
      await page.goto(real + '#/lesson/li-bees'); await page.locator('article.notes .part').first().waitFor(); await to(page, 'courses'); await page.locator('h1').first().waitFor()
      ok(asked.join() === real + '_vercel/insights/script.js', `asked for: ${asked}`); ok(!broken.length, broken.join())
      const sent = await page.evaluate(() => (window.vaq ?? []).filter(([k]) => k === 'beforeSend').map(([, f]) => f({ type: 'pageview', url: location.href }).url)); ok(sent.join() === real, `address sent: ${sent}`); await ctx.close()
    }
    await visit((r) => r.fulfill({ contentType: 'text/javascript', body: '' })); await visit((r) => r.fulfill({ status: 404, body: '' }))
    const page = await open(), asked = []; page.on('request', (r) => r.url().includes('/_vercel/') && asked.push(r.url())); await page.reload(); await page.locator('h1').first().waitFor(); ok(!asked.length, 'counted away from the real address')
    clean(page); return 'a visit is counted once at the real address, without the lesson, and never elsewhere'
  },
  async keyboard() {
    const page = await open(); await page.keyboard.press('Tab'); ok((await page.evaluate(() => document.activeElement.textContent)) === 'Skip to the page', 'no skip link')
    const reach = async (name) => { for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); if (await page.evaluate((n) => (document.activeElement.textContent || document.activeElement.id || document.activeElement.name) === n || document.activeElement.id === n || document.activeElement.name === n, name)) return } throw new Error(`cannot reach ${name} by keyboard`) }
    await reach('Read today’s lesson'); await page.keyboard.press('Enter'); await page.locator('article.notes h1').waitFor()
    await page.evaluate(() => document.querySelector('.asks').scrollIntoView()); await page.evaluate(() => { document.querySelector('.asks summary').focus() }); await page.keyboard.press('Enter'); await page.locator('.asks details[open]').first().waitFor()
    await reach('Next lesson'); await page.keyboard.press('Enter'); await page.waitForFunction(() => location.hash.endsWith('m1-familiar-word'))
    clean(page); return 'a lesson can be read and finished with the keyboard alone'
  },
}
// A name picks one part; the start of a name, such as read- or layout-phone, picks all that begin with it.
const want = process.argv.slice(2), names = Object.keys(parts).filter((k) => !want.length || want.some((w) => k === w || (w.endsWith('-') && k.startsWith(w)) || k.startsWith(`${w}-`)))
let failed = 0
// Four at a time, so the computer is not overloaded and timings stay honest.
const queue = [...names]
await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = queue.shift());) { const t = Date.now(); try { console.log(`pass  ${k}: ${await parts[k]()} (${((Date.now() - t) / 1000).toFixed(1)}s)`) } catch (e) { failed++; await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p, i) => names.length === 1 && p.screenshot({ path: `test-artifacts/fail-${k}-${i}.png` }))); const seen = browser.contexts().flatMap((c) => c.pages()).flatMap((p) => p.problems ?? []); console.log(`FAIL  ${k}: ${e.message.slice(0, 2500)}${names.length === 1 ? `\n      page errors: ${seen.join(' | ') || 'none'}` : ''}`) } } }))
await browser.close(); server.close()
console.log(failed ? `${failed} of ${names.length} failed` : `All ${names.length} browser checks passed`); process.exit(failed ? 1 : 0)
