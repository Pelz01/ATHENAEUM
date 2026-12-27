# What was tested

Last full run: 27 December 2026, on Windows 11 with Node 24. Everything below passed.

## Logic and content: 22 checks (`npm test`)

Recall dates, time zones, calibration maths, backup and restore of every kind of record, refusal of damaged backups, and the structure and links of all course content.

## In a browser: 13 checks (`npm run test:e2e`)

| Check | What it does |
| --- | --- |
| week1, week2, week3 | Works through all 21 lessons: 134 steps, 90 answers, 29 recall questions |
| firstDay | Drafts survive a reload. The first answer stays beside its revision |
| entrance | The five opening questions are saved |
| recall | Questions return on time, are answered before being shown, and are rescheduled |
| microphone | A recording plays after a reload and after restoring a backup in a fresh browser |
| quickHands | A double tap saves once. Words typed straight after saving are kept |
| microphoneDenied | Everything works in writing if the microphone is refused |
| keyboard | A first answer can be given without a mouse |
| publishing | The site still opens after an update removes the old files from the host. Files that arrive wrong are refused. A damaged offline copy repairs itself and keeps the work |
| offline | The site reloads, saves and moves between pages with the network off |
| layout | 66 page views at phone (360 px, largest text), tablet (dark) and laptop sizes. Nothing is cut off, and the automatic accessibility checks (WCAG AA) find no violations |

The pages were also looked at by eye at phone and laptop size.

## Not tested

- A real phone or tablet. Phone size was simulated on a computer
- Safari and Firefox. Only Chromium, the engine behind Chrome and Edge, was used. The recorder used Chromium's built-in test microphone
- A screen reader used by a person
- The final web address, because hosting isn't connected yet
- Whether the course improves anyone's thinking. Only use will show that

The 14 source links were opened and checked on 27 December 2026. Links can break later.
