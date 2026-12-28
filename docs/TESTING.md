# What was tested

Last full run: 27 December 2026, on Windows 11 with Node 24. Everything below passed.

## Logic and content: 61 checks (`npm test`)

Recall dates, time zones, backup and restore of every kind of record, and refusal of damaged backups. For every lesson: its length, that its reading time matches that length, that its text displays properly, and that its sources and tables are complete. The sums used in the lessons are worked out again.

## In a browser: 14 checks (`npm run test:e2e`, under a minute)

| Check | What it does |
| --- | --- |
| week1, week2, week3 | Opens and finishes all 21 lessons. None asks for writing or recording, and answers stay folded until opened |
| place | A long lesson opens again at the section where the reader stopped. A double tap finishes it once |
| again | A reader sees the day they started. Starting again asks first, clears lessons and questions, and keeps anything they once wrote |
| remember | Questions return on the first page, and a remembered one waits longer |
| saved | Answers, notes, debates and recordings from the first version can be read, played, backed up and restored in a fresh browser |
| search | Finds words inside lessons, with or without tone marks |
| keyboard | A lesson can be read and finished without a mouse |
| publishing | The site still opens after an update removes the old files from the host. Files that arrive wrong are refused. A damaged offline copy repairs itself |
| offline | The site reloads, saves and moves between pages with the network off |
| layoutPhone, layoutLaptop, layoutTabletDark | 96 page views, including every lesson. The phone view is 360 px wide with the largest text. Nothing is cut off, drawings included, and the automatic accessibility checks (WCAG AA) find no violations |

On the live address, all 21 lessons were opened at phone and laptop size, and the site reloaded with the network off.

The main pages and all the drawings were also looked at by eye.

## Not tested

- A real phone or tablet. Phone size was simulated on a computer
- Safari and Firefox. Only Chromium, the engine behind Chrome and Edge, was used
- A screen reader used by a person
- Whether the course improves anyone's thinking. Only use will show that
