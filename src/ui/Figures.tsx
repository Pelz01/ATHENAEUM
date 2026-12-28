import type { ReactNode } from 'react'
import type { FigureName } from '../lib/content'

/** Drawings used by the lesson notes. They take their colours from the page, so they work in both themes. */

const CHAINS = {
  A: 'M92 75 L150 79 A6 6 0 0 1 150 91 L92 95 A10 10 0 0 1 92 75 Z',
  B: 'M92 75 L50 79 A6 6 0 0 0 50 91 L92 95 A10 10 0 0 0 92 75 Z',
  C: 'M50 75 L150 75 A10 10 0 0 1 150 95 L50 95 A10 10 0 0 1 50 75 Z',
}
const SAYS = { A: 'the chain joins the pedals to the front wheel', B: 'the chain joins the pedals to the back wheel', C: 'the chain goes round the pedals and both wheels' }

const Bicycle = ({ k }: { k: keyof typeof CHAINS }) => (
  <svg viewBox="8 22 184 102" role="img" aria-label={`Bicycle ${k}: ${SAYS[k]}`}>
    <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="50" cy="85" r="34" /><circle cx="150" cy="85" r="34" />
      <path d="M50 85 L80 44 L92 85 Z M80 44 L133 44 M92 85 L136 50 M131 34 L150 85 M131 34 L143 30 M80 44 L78 36 M70 35 L87 35" />
      <path d="M92 85 L99 103 M94 104 L105 103" />
    </g>
    <path d={CHAINS[k]} fill="none" stroke="var(--burgundy)" strokeWidth="3.5" strokeDasharray="5 2.5" />
  </svg>
)

const Tag = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g><circle cx={x} cy={y} r="13" fill="var(--ink)" /><text x={x} y={y + 5.5} textAnchor="middle" style={{ fill: 'var(--bg)' }}>{n}</text></g>
)
const Arrow = ({ x, y }: { x: number; y: number }) => <path d={`M${x} ${y} h26 m-8 -6 l8 6 l-8 6`} fill="none" stroke="var(--burgundy)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

const Fridge = () => (
  <svg viewBox="0 0 376 312" role="img" aria-label="A loop of pipe runs through a fridge and out behind it. Inside, at 1, heat goes into the pipe. At 2 the compressor squeezes the gas. Outside, at 3, heat leaves the pipe into the kitchen. At 4 the liquid passes through a narrow opening and goes back inside.">
    <rect x="6" y="6" width="184" height="300" rx="6" fill="var(--fill)" stroke="var(--ink)" strokeWidth="2" />
    <text x="18" y="34">Inside the fridge</text><text x="206" y="34">Your kitchen</text>
    <g fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M212 80 H96 V256 H196" stroke="var(--olive)" /><path d="M228 256 H284 V80 H226" stroke="var(--burgundy)" />
    </g>
    <circle cx="212" cy="256" r="20" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2" />
    <path d="M206 72 L219 80 L206 88 Z M232 72 L219 80 L232 88 Z" fill="var(--ink)" />
    {[136, 168, 200].map((y) => <g key={y}><Arrow x={60} y={y} /><Arrow x={296} y={y} /></g>)}
    <text x="12" y="174">Heat</text><text x="330" y="174">Heat</text>
    <Tag x={96} y={112} n={1} /><Tag x={212} y={256} n={2} /><Tag x={284} y={112} n={3} /><Tag x={219} y={56} n={4} />
  </svg>
)

const INK = 'var(--ink)', RED = 'var(--burgundy)', FAINT = 'var(--line)'
const Art = ({ h, label, children }: { h: number; label: string; children: ReactNode }) => <svg viewBox={`0 0 376 ${h}`} role="img" aria-label={label}>{children}</svg>
const Fig = ({ caption, children }: { caption?: string; children: ReactNode }) => <figure className="wide-art">{children}{caption && <figcaption>{caption}</figcaption>}</figure>
const Red = ({ x, y, end, children }: { x: number; y: number; end?: boolean; children: ReactNode }) => <text x={x} y={y} textAnchor={end ? 'end' : undefined} style={{ fill: RED }}>{children}</text>
const line = (pts: [number, number][]) => `M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}`

const Bucket = ({ x, shades, name, result }: { x: number; shades: string[]; name: string; result: string }) => (
  <g>
    <text x={x} y="24" textAnchor="middle">{name}</text>
    {shades.map((f, i) => <circle key={i} cx={x + (i % 2 ? 9 : -9)} cy={54 + i * 27} r="11" fill={f} stroke={INK} strokeWidth="1.5" />)}
    <path d={`M${x - 48} 206 L${x - 36} 276 H${x + 36} L${x + 48} 206`} fill="var(--fill)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    <text x={x} y="248" textAnchor="middle">{result}</text>
  </g>
)

const House = () => <g fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round"><path d="M0 40 L34 12 L68 40 M7 36 V92 H61 V36 M27 92 V64 H42 V92 M15 46 H25 V56 H15 Z M46 46 H55 V56 H46 Z" /></g>
const Rider = () => <g fill="none" stroke={RED} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="16" cy="72" r="15" /><circle cx="68" cy="72" r="15" /><path d="M16 72 L32 48 L42 72 Z M32 48 H60 M42 72 L62 48 M58 42 L68 72 M32 46 L46 20 L58 40 M34 44 L46 58 L42 72" /><circle cx="50" cy="11" r="7" /></g>
/** Many faint copies side by side: what a slow photograph makes of something that moves across the frame. */
const Smear = ({ children }: { children: ReactNode }) => <>{Array.from({ length: 30 }, (_, i) => <g key={i} transform={`translate(${i * 2 - 30})`} opacity=".07">{children}</g>)}</>
const Shot = ({ y, title, still }: { y: number; title: string; still: boolean }) => {
  const houses = <>{[32, 276].map((x) => <g key={x} transform={`translate(${x} ${y + 28})`}><House /></g>)}</>, rider = <g transform={`translate(146 ${y + 44})`}><Rider /></g>
  return <g><text x="2" y={y + 6}>{title}</text><svg x="0" y={y + 18} width="376" height="124" viewBox={`0 ${y + 18} 376 124`}><rect x="1" y={y + 19} width="374" height="122" fill="none" stroke={INK} strokeWidth="1.5" />{still ? <>{houses}<Smear>{rider}</Smear></> : <><Smear>{houses}</Smear>{rider}</>}</svg></g>
}

const orbit = (bulge: number) => line(Array.from({ length: 46 }, (_, i): [number, number] => { const a = (i * 2 * Math.PI) / 180, r = 190 + bulge * Math.exp(-(((i * 2 - 45) / 17) ** 2)); return [34 + r * Math.cos(a), 270 - r * Math.sin(a)] }))

const Points = ({ pts, colour, square }: { pts: [number, number][]; colour: string; square?: boolean }) => <>
  <path d={line(pts)} fill="none" stroke={colour} strokeWidth="2.5" strokeDasharray={square ? '7 5' : undefined} />
  {pts.map(([x, y]) => square ? <rect key={x} x={x - 5} y={y - 5} width="10" height="10" fill={colour} /> : <circle key={x} cx={x} cy={y} r="5.5" fill={colour} />)}
</>
const plates = (n: number) => 46 + n * 2, naira = (n: number) => 262 - n * 0.0036
const said = (v: number) => 56 + (v - 50) * 5.8, right = (v: number) => 262 - v * 2.3
const kept = (v: number) => 34 + (88 - v) * 4.2
const quarter = (i: number) => 62 + i * 68
const year = (t: number) => 14 + t * 6.5, million = (m: number) => 262 - m * 50

const STRENGTHS = [
  ['1. I saw it', '“Eleven people clicked the red button yesterday.”', 'I counted them'],
  ['2. I’d bet a lot on it', '“Most of our visitors are on phones.”', 'Six months of records'],
  ['3. I lean this way', '“The shorter page probably sells better.”', 'One small test'],
  ['4. I’m guessing', '“People may be leaving because of the delivery fees.”', 'Two customers said so'],
  ['5. I don’t know', '“No idea whether this would work in Ghana.”', 'Nothing yet'],
]

export const FIGURES: Record<FigureName, ReactNode> = {
  bicycles: (
    <figure><div className="bikes">{(['A', 'B', 'C'] as const).map((k) => <div key={k}><Bicycle k={k} /><p>{k}</p></div>)}</div>
      <figcaption>The chain is the dashed red line.</figcaption></figure>
  ),
  knowing: (
    <figure><table><thead><tr><th scope="col">If you…</th><th scope="col">With a bicycle, you can…</th></tr></thead><tbody>
      <tr><th scope="row">Recognise it</th><td>spot one in the street</td></tr>
      <tr><th scope="row">Remember it</th><td>say that it has two wheels, pedals and a chain</td></tr>
      <tr><th scope="row">Understand it</th><td>explain why the chain has to go to the back wheel</td></tr>
    </tbody></table></figure>
  ),
  fridge: (
    <figure className="wide-art"><Fridge />
      <figcaption>The numbers match the four steps above. The arrows show heat going into the pipe inside the fridge and out of it in the kitchen.</figcaption></figure>
  ),
  buckets: (
    <Fig caption="Each circle is a little light arriving. The bucket on the left gets the same light every time. The one on the right gets something different every time, and mixes it.">
      <Art h={286} label="Two buckets collecting light. Under the still rock, four drops of the same shade fall in. Under the moving river, the drops are white, dark, grey and light.">
        <Bucket x={92} name="Under the still rock" result="Sharp" shades={['var(--rule)', 'var(--rule)', 'var(--rule)', 'var(--rule)', 'var(--rule)']} />
        <Bucket x={284} name="Under the river" result="Smooth" shades={['var(--bg)', INK, 'var(--rule)', 'var(--line)', INK]} />
      </Art></Fig>
  ),
  panning: (
    <Fig caption="It’s the same street and the same cyclist. Only the camera is doing something different.">
      <Art h={318} label="Two photographs of a cyclist passing houses. With the camera held still, the houses are sharp and the cyclist is smeared. With the camera turning to follow the cyclist, the cyclist is sharp and the houses are smeared.">
        <Shot y={10} still title="The camera stays still" /><Shot y={174} still={false} title="The camera follows the cyclist" />
      </Art></Fig>
  ),
  neptune: (
    <Fig caption="The dashed line is where Newton’s law said that Uranus should go. The solid line is where it went. The drawing makes the difference much bigger than it was.">
      <Art h={300} label="Part of the path of Uranus around the Sun. The real path bulges away from the expected one, towards an unseen planet further out.">
        <circle cx="34" cy="270" r="15" fill={INK} /><text x="58" y="276">Sun</text>
        <path d={orbit(0)} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 6" /><path d={orbit(30)} fill="none" stroke={RED} strokeWidth="3" />
        <circle cx="189.6" cy="114.4" r="9" fill={RED} /><text x="214" y="130">Uranus</text>
        <path d="M200 104 L226 78 m-12 1 l12 -1 l-1 12" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="244" cy="60" r="12" fill="var(--bg)" stroke={INK} strokeWidth="2.5" /><text x="232" y="34">Unseen planet</text>
      </Art></Fig>
  ),
  converge: (
    <Fig caption="Each line is too weak to do any harm on its way in. Only where they meet does their strength add up.">
      <Art h={270} label="Eight thin rays come from all sides and meet at one point in the middle.">
        <ellipse cx="188" cy="135" rx="118" ry="92" fill="var(--fill)" stroke={INK} strokeWidth="2" />
        {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 + 0.39; return <path key={i} d={line([[188 + 180 * Math.cos(a), 135 + 132 * Math.sin(a)], [188 + 16 * Math.cos(a), 135 + 16 * Math.sin(a)]])} stroke={RED} strokeWidth="2" /> })}
        <circle cx="188" cy="135" r="16" fill={RED} />
      </Art></Fig>
  ),
  steps: (
    <Fig caption="She earns money only while the black line is above the red one. The numbers show what’s left each day.">
      <Art h={316} label="Daily money by plates sold. The fixed cost is 16,000 naira up to 75 plates and then jumps to 50,000. Each plate brings in 400. At 60 plates 8,000 is left. At 100 plates she loses 10,000. At 145 plates 8,000 is left again.">
        <path d={`M${plates(0)} 20 V${naira(0)} H${plates(162)}`} fill="none" stroke={INK} strokeWidth="1.5" />
        <path d={`M${plates(0)} ${naira(16000)} H${plates(75)} V${naira(50000)} H${plates(162)}`} fill="none" stroke={RED} strokeWidth="3" />
        <path d={line([[plates(0), naira(0)], [plates(162), naira(64800)]])} stroke={INK} strokeWidth="2.5" />
        {[60, 100, 145].map((n) => <g key={n}><path d={`M${plates(n)} ${naira(n * 400)} V${naira(n > 75 ? 50000 : 16000)}`} stroke={INK} strokeWidth="2" strokeDasharray="3 3" /><circle cx={plates(n)} cy={naira(n * 400)} r="5" fill={INK} /><text x={plates(n)} y="283" textAnchor="middle">{n}</text></g>)}
        <text x="154" y="164" textAnchor="end">+₦8,000</text><text x="256" y="146">−₦10,000</text><text x="326" y="40" textAnchor="end">+₦8,000</text>
        <Red x={52} y={197}>Fixed cost</Red><text x="204" y="222">Money from plates</text><text x="204" y="308" textAnchor="middle">Plates sold in a day</text>
      </Art></Fig>
  ),
  calibration: (
    <Fig caption="On the dashed line, what you say and what happens are the same. Sade’s 60s are on it. Her 90s are far below it.">
      <Art h={322} label="How sure Sade was against how often she was right. When she said 60 percent she was right 60 percent of the time. When she said 90 percent she was also right only 60 percent of the time.">
        {[0, 50, 100].map((v) => <g key={v}><path d={`M50 ${right(v)} H352`} stroke={FAINT} strokeWidth="1.5" /><text x="42" y={right(v) + 6} textAnchor="end">{v}</text></g>)}
        {[60, 70, 80, 90, 100].map((v) => <text key={v} x={said(v)} y="286" textAnchor="middle">{v}</text>)}
        <path d={line([[said(50), right(50)], [said(100), right(100)]])} stroke={INK} strokeWidth="2" strokeDasharray="6 6" />
        <path d={`M${said(90)} ${right(90)} V${right(60)}`} stroke={RED} strokeWidth="2.5" />
        <circle cx={said(60)} cy={right(60)} r="7" fill={INK} /><circle cx={said(90)} cy={right(60)} r="7" fill={RED} />
        <Red x={352} y={right(60) + 45} end>30 points too sure</Red>
        <text x="50" y="20">Right, out of 100</text><text x="352" y="314" textAnchor="end">How sure she said she was, %</text>
      </Art></Fig>
  ),
  forgetting: (
    <Fig caption="How much of the passage each group could still remember.">
      <Art h={286} label="Three groups after five minutes and after a week. Only reading: 83 percent, then 40. Recalling once: 78, then 56. Recalling three times: 71, then 61.">
        {([[83, 40, 'only read', INK], [78, 56, 'recalled once', 'var(--olive)'], [71, 61, 'recalled 3 times', RED]] as const).map(([a, b, name, c]) => <g key={name} style={{ fill: c }}><Points pts={[[54, kept(a)], [198, kept(b)]]} colour={c} /><text x="44" y={kept(a) + 6} textAnchor="end" style={{ fill: c }}>{a}%</text><text x="210" y={kept(b) + 6} style={{ fill: c }}>{b}% {name}</text></g>)}
        <text x="54" y="276" textAnchor="middle">5 minutes</text><text x="198" y="276" textAnchor="middle">1 week</text>
      </Art></Fig>
  ),
  dk: (
    <Fig caption="100 would mean better than everyone else, and 50 is the middle.">
      <Art h={300} label="Four groups from the lowest scorers to the highest. Their real standing rises from 12 to 37, 63 and 87. Their guesses rise only from 58 to 62, 67 and 75.">
        {[0, 50, 100].map((v) => <g key={v}><path d={`M46 ${right(v)} H290`} stroke={FAINT} strokeWidth="1.5" /><text x="38" y={right(v) + 6} textAnchor="end">{v}</text></g>)}
        <Points colour={RED} square pts={[58, 62, 67, 75].map((v, i) => [quarter(i), right(v)])} /><Points colour={INK} pts={[12, 37, 63, 87].map((v, i) => [quarter(i), right(v)])} />
        <text x="280" y={right(87) + 6}>Really</text><Red x={280} y={right(75) + 10}>Guessed</Red>
        <text x={quarter(0) - 14} y="288">Lowest</text><text x={quarter(3)} y="288" textAnchor="middle">Highest</text>
      </Art></Fig>
  ),
  ladder: (
    <figure><table className="fold"><thead><tr><th scope="col">Strength</th><th scope="col">How it sounds</th><th scope="col">What it rests on</th></tr></thead>
      <tbody>{STRENGTHS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td><span className="label" aria-hidden>What it rests on</span>{c}</td></tr>)}</tbody></table></figure>
  ),
  stakes: (
    <figure><table className="quad"><thead><tr><td /><th scope="col">Easy to undo</th><th scope="col">Hard to undo</th></tr></thead><tbody>
      <tr><th scope="row">Cheap if I’m wrong</th><td>Just do it</td><td>Sleep on it</td></tr>
      <tr><th scope="row">Expensive if I’m wrong</th><td>Start small</td><td className="strong">Slow right down</td></tr>
    </tbody></table></figure>
  ),
  flip: (
    <Fig>
      <Art h={272} label="Four steps in a loop. 1, say what was found. 2, turn it round. 3, ask what you would object to. 4, bring the objections back to what was found.">
        {[[8, '1. What was found'], [204, '3. What would I object to?']].map(([y, t]) => <g key={t}><rect x="28" y={y} width="320" height="60" rx="4" fill="var(--fill)" stroke={INK} strokeWidth="2" /><text x="188" y={+y + 37} textAnchor="middle">{t}</text></g>)}
        <path d="M60 78 V192 m-8 -10 l8 10 l8 -10 M316 194 V80 m-8 10 l8 -10 l8 10" fill="none" stroke={RED} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <text x="76" y="118">2. Turn it round</text><text x="300" y="168" textAnchor="end">4. Bring them back</text>
      </Art></Fig>
  ),
  compound: (
    <Fig caption="₦100,000 at 10% a year. For ten years you can hardly see the difference.">
      <Art h={308} label="Two lines over 40 years. If each year's gain is taken out, the total rises in a straight line to 500,000 naira. If it is left in, it curves up to about 4.5 million.">
        <path d={`M${year(0)} ${million(0)} H${year(40)}`} stroke={INK} strokeWidth="1.5" />
        {[0, 10, 20, 30, 40].map((t) => <text key={t} x={year(t)} y="284" textAnchor="middle">{t}</text>)}
        <path d={line([[year(0), million(0.1)], [year(40), million(0.5)]])} stroke={INK} strokeWidth="2.5" />
        <path d={line(Array.from({ length: 41 }, (_, t): [number, number] => [year(t), million(0.1 * 1.1 ** t)]))} fill="none" stroke={RED} strokeWidth="3" />
        <Red x={284} y={million(4.526) + 2}>Left in</Red><Red x={284} y={million(4.526) + 24}>₦4.5m</Red><text x="284" y={million(0.5) - 6}>Taken out</text><text x="284" y={million(0.5) + 16}>₦0.5m</text>
        <text x={year(20)} y="304" textAnchor="middle">Years</text>
      </Art></Fig>
  ),
  blindspot: (
    <Fig caption="Close your left eye and look at the cross. Move slowly closer or further away until the dot disappears.">
      <Art h={110} label="A cross on the left and a black dot on the right, with empty space between them.">
        <path d="M26 55 H54 M40 41 V69" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /><circle cx="326" cy="55" r="13" fill={INK} />
      </Art></Fig>
  ),
  mullerlyer: (
    <Fig caption="The two long lines are exactly the same length. Lay a piece of paper beside them.">
      <Art h={150} label="Two horizontal lines of the same length. The upper one has small arms that open outwards at each end, and looks longer. The lower one has arms that fold inwards, and looks shorter.">
        <path d="M78 40 H298 M56 18 L78 40 L56 62 M320 18 L298 40 L320 62" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M78 112 H298 M100 90 L78 112 L100 134 M276 90 L298 112 L276 134" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </Art></Fig>
  ),
}
