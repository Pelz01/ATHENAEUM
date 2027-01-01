# Athenaeum

A personal university that runs in the browser. It gives you one lesson a day, written as full notes: about 25 minutes of reading in plain language, with drawings, examples and sources. There's nothing to write or hand in.

**Ready now:** the whole first group, Thinking, and the first four courses of the second group, People and money. That's nine courses of three weeks each, 189 lessons and about 75 hours of reading:

- Metacognition
- Cognitive science
- Statistics and probability
- Neuroplasticity
- Linguistics
- Behavioral economics
- Evolutionary psychology
- Social psychology
- Game theory

The other 11 subjects are planned, and marked “Coming later” in the site.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5190.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the site while you edit it |
| `npm run build` | Checks the code and builds the finished site into `dist/` |
| `npm run preview` | Serves the finished build at http://localhost:5191 |
| `npm test` | Checks the logic and all the course content |
| `npm run test:e2e` | Works through the built site in a real browser engine (run `npm run build` first) |
| `npm run check` | All of the above checks, in order |

The browser test needs Chromium once: `npx playwright-core install chromium-headless-shell`.

## Where it's hosted

See [docs/DEPLOY.md](docs/DEPLOY.md).

## Guides

- [How to study with it](docs/STUDY-GUIDE.md)
- [Backing up your work](docs/BACKUP.md)
- [Writing a new course](docs/WRITING-LESSONS.md)
- [Why it's built this way](docs/DECISIONS.md)
- [What was tested](docs/TESTING.md)
- [Progress and what's next](PROGRESS.md)

## Where things are

```
content/     every lesson, source and book, as plain text (YAML)
src/lib/     dates, recall schedule, storage, backup
src/pages/   one file per area of the site
src/ui/      shared parts, including every drawing
tests/       logic and content checks
scripts/     the browser test
```

## Privacy

There are no accounts. Your progress stays in your browser. So does anything you wrote in the first version.

Visits to the live site are counted with Vercel Web Analytics. It uses no cookies, and shows totals such as visitors per day, country and type of device. Which lesson you open isn't sent. The code is in `src/lib/count.ts`, and it does nothing on a copy of the site at another address.
