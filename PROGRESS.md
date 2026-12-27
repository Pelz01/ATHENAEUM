# Progress

Read this first when picking the work up again. Last updated 27 December 2026.

## Done

- The site: Today, Study, Library, Practice, Portfolio, Settings, search, offline use, backup and restore
- Metacognition: 21 lessons over three weeks, with worked examples, word lists, summaries, recall questions, two confidence quizzes, a simulation and debates
- 10 short pieces, 11 speaking topics, 4 debates, 14 checked sources, a book chosen for each of the 20 subjects
- Checks: see [docs/TESTING.md](docs/TESTING.md)

## Not done

- Lessons for the other 19 subjects. They are outlines only
- Trying it on a real phone, and in Safari or Firefox
- Hosting: the subdomain still has to be connected, see [docs/DEPLOY.md](docs/DEPLOY.md)

## Next task

Build the second course, **Cognitive science**.

1. Make `src/lib/curriculum.ts` load more than one course, and let Study and Today choose the current one. Keep every existing lesson id as it is.
2. Write `content/courses/cognitive-science/`, following [docs/WRITING-LESSONS.md](docs/WRITING-LESSONS.md). Open and check each source before using it.
3. Extend `tests/content.test.ts` and `scripts/e2e.mjs` to cover the new course.
4. Run `npm run check`, look at the pages at phone and laptop size, and update this file.

After that, take the subjects in the order in `content/programme.yaml`.
