import { useEffect, useRef, useState } from 'react'
import { plainDay, startDay } from '../lib/dates'
import { once, startAgain, type Progress } from '../lib/db'
import { go, useApp } from '../lib/hooks'

/** When the reader began, and a way back to day 1. Shown only once something has been read. */
export function StartAgain({ progress }: { progress: Progress[] }) {
  const { settings, say } = useApp()
  const [sure, setSure] = useState(false)
  const ask = useRef<HTMLParagraphElement>(null), open = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (sure) ask.current?.focus() }, [sure])
  const began = startDay(progress, settings.tz)
  if (!began) return null
  if (!sure) return <p className="soft">You started on {plainDay(began)}. <button ref={open} type="button" className="link" onClick={() => setSure(true)}>Start again from day 1</button></p>
  return (
    <div className="alert stack">
      <p ref={ask} tabIndex={-1}><strong>Start again from day 1?</strong> This clears your finished lessons, your place in each one, and the questions waiting for you. It can’t be undone.</p>
      <div className="row">
        <button type="button" onClick={() => once(async () => { await startAgain(); go('today'); window.scrollTo(0, 0); say('You’re back at day 1') })}>Yes, start again</button>
        <button type="button" onClick={() => { setSure(false); setTimeout(() => open.current?.focus()) }}>Cancel</button>
      </div>
    </div>
  )
}
