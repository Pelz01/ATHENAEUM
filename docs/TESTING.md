# What was tested

Last full run: 1 January 2027, on Windows 11 with Node 24. Everything below passed.

## Logic and content: 397 checks (`npm test`)

Recall dates, time zones, backup and restore of every kind of record, and refusal of damaged backups. For every lesson: its length, that its reading time matches that length, that its text displays properly, and that its sources and tables are complete. The sums used in the lessons are worked out again.

## In a browser: 69 checks (`npm run test:e2e`, a few minutes)

| Check | What it does |
| --- | --- |
| read-course-week, 27 in all | Opens and finishes every lesson of every course. None asks for writing or recording, and answers stay folded until opened |
| place | A long lesson opens again at the section where the reader stopped. A double tap finishes it once |
| courses | Subjects, weeks and lessons open in turn, each lesson says where it belongs, and old addresses still work |
| again | A reader sees the day they started. Starting again asks first, clears lessons and questions, and keeps anything they once wrote |
| remember | Questions return on the first page, and a remembered one waits longer |
| saved | Answers, notes, debates and recordings from the first version can be read, played, backed up and restored in a fresh browser |
| search | Finds words inside lessons, with or without tone marks |
| keyboard | A lesson can be read and finished without a mouse |
| publishing | The site still opens after an update removes the old files from the host. Files that arrive wrong are refused. A damaged offline copy repairs itself |
| update | A new version keeps the lessons already saved and fetches only what changed |
| weakConnection | A lesson that can't be fetched says so, and opens on the next try |
| counter | A visit is counted once at the real address, without saying which lesson is open, and never on a copy. The site works if the counter is blocked |
| offline | The site reloads, saves and moves between pages with the network off, including lessons that were never opened before |
| layout-size-course, 30 in all | 597 page views: every page and every lesson at three sizes. The phone view is 360 px wide with the largest text. Nothing is cut off, drawings included, and the automatic accessibility checks (WCAG AA) find no violations |

One part can be run alone, for example `node scripts/e2e.mjs read-linguistics` or `node scripts/e2e.mjs layout-phone`.

Every link in the source list was opened by a script when it was added, except those of books and a few articles, and the titles were compared by eye.

The course pages, a new lesson and the drawings were also looked at by eye, at phone and laptop size.

## Not tested

- A real phone or tablet. Phone size was simulated on a computer
- Safari and Firefox. Only Chromium, the engine behind Chrome and Edge, was used
- A screen reader used by a person
- Whether the course improves anyone's thinking. Only use will show that
