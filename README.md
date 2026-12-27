# Athenaeum

A personal university that runs in the browser. You answer a question before you read, study the idea, test it, and answer again. Your first answers are never overwritten, so you can see how your thinking changes.

**Ready now:** one complete three-week course, Metacognition, with 21 daily lessons. The other 19 subjects are planned in outline and clearly marked as outlines in the site.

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

## Put it on your own address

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
content/     every lesson, question, source and book, as plain text (YAML)
src/lib/     dates, recall schedule, calibration maths, storage, backup
src/pages/   one file per area of the site
src/ui/      shared parts: recorder, debate, quiz, answer boxes
tests/       logic and content checks
scripts/     the browser test
```

## Privacy

There is no server, account or tracking. Answers, recordings and photos stay in the browser they were made in. Nothing you write goes into this repository.
