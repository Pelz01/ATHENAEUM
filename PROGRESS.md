# Progress

Read this first when picking the work up again. Last updated 27 December 2026.

## Done

- The site: Today, Lessons, Library, Search, Settings, offline use, backup and restore
- Metacognition: 21 lessons over three weeks, rewritten as notes. Day 1 takes about 9 minutes and the others 20 to 24. 15 drawings, a word list, and questions that come back on later days
- 10 short pieces, a book chosen for each of the 20 subjects, and a list of every source used
- Work saved in the first version (answers, notes, recordings) can still be opened from Settings
- Checks: see [docs/TESTING.md](docs/TESTING.md)

## Not done

- Lessons for the other 19 subjects. They are outlines only
- Trying it on a real phone, and in Safari or Firefox
- Hosting: the subdomain still has to be connected, see [docs/DEPLOY.md](docs/DEPLOY.md)

## Next task

Build the second course, **Cognitive science**.

1. Make `src/lib/curriculum.ts` load more than one course, and let Lessons and Today choose the current one. Keep every existing lesson id as it is.
2. Write `content/courses/cognitive-science/`, following [docs/WRITING-LESSONS.md](docs/WRITING-LESSONS.md). Open and check each source before using it.
3. Extend `tests/content.test.ts` and `scripts/e2e.mjs` to cover the new course.
4. Run `npm run check`, look at the pages at phone and laptop size, and update this file.

After that, take the subjects in the order in `content/programme.yaml`.
