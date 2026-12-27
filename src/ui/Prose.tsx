import { Fragment, type ReactNode } from 'react'

/** A small, safe Markdown subset: paragraphs, lists, quotations, bold and italic. It never inserts raw HTML. */
export function inline(s: string): ReactNode {
  return s.split(/(\*\*[^*]+(?:\*[^*]+\*[^*]*)*\*\*|\*[^*]+\*)/g).map((p, i) =>
    p.startsWith('**') && p.length > 4 ? <strong key={i}>{inline(p.slice(2, -2))}</strong>
    : p.startsWith('*') && p.length > 2 ? <em key={i}>{p.slice(1, -1)}</em>
    : <Fragment key={i}>{p}</Fragment>)
}
function blocks(src: string): ReactNode[] {
  return src.trim().split(/\n\s*\n/).map((b, i) => {
    const lines = b.split('\n').map((l) => l.trim())
    if (lines.every((l) => l.startsWith('>'))) return <blockquote key={i}>{blocks(lines.map((l) => l.replace(/^> ?/, '')).join('\n'))}</blockquote>
    if (lines.every((l) => /^- /.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>
    if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+\. /, ''))}</li>)}</ol>
    return <p key={i}>{inline(lines.join(' '))}</p>
  })
}
/** Quotations with blank ">" lines are one quotation. */
export const Prose = ({ text }: { text: string }) => <div className="prose">{blocks(text)}</div>
