# Progress

Read this first when picking the work up again. Last updated 2 January 2027.

## Done

- The site: Today, Courses, Library, Search, Settings, offline use, backup and restore
- The first group, Thinking: five courses of 21 lessons each (Metacognition, Cognitive science, Statistics and probability, Neuroplasticity, Linguistics). Every lesson has more than 4,600 words, except day 1 of Metacognition, which is short on purpose. A word list, and questions that come back on later days
- Behavioral economics, the first course of the group People and money: 21 lessons. Day 6 of week 3 says which famous findings have shrunk or were withdrawn
- Evolutionary psychology, the second course of that group: 21 lessons. Every claim gets a stamp, from “holds” to “gone”. Day 6 of week 3 is about how the field was used to rank and harm people
- Social psychology, the third course of that group: 21 lessons, told through one hostel corridor. Many famous studies in this field didn't hold up, and day 6 of week 3 is about how that came out
- Game theory, the fourth course of that group: 21 lessons, told through one market whose lease runs out. Day 6 of week 3 is about what the subject can't do
- Network science, the fifth and last course of that group: 21 lessons, told through the same market three weeks later. Day 6 of week 3 is about who owns a map of people, and which famous claims were made too loudly
- Courses are grouped: group, subject, week, lesson. A subject shows up as soon as its folder exists in `content/courses/`
- Each lesson is its own small file, fetched when it's opened. The first visit downloads about 240 kB of program instead of 1.2 MB, and the rest is saved in the background for reading offline
- 10 short pieces, a book chosen for each of the 20 subjects, and a list of every source used
- Work saved in the first version (answers, notes, recordings) can still be opened from Settings
- Hosting: live at https://athenaeum.pelz.fyi, see [docs/DEPLOY.md](docs/DEPLOY.md)
- Checks: see [docs/TESTING.md](docs/TESTING.md)

## Not done

- Lessons for the other 10 subjects. The site says “Coming later” next to them
- Trying it on a real phone, and in Safari or Firefox

## Next task

Write the first course of the third group, Body: **Chronobiology**.

1. Write `content/courses/chronobiology/`, following [docs/WRITING-LESSONS.md](docs/WRITING-LESSONS.md). Open and check each source before using it. Read the last lesson of Network science first, because it ends on the question the next course asks: why is somebody who mends things at two in the morning no use at seven?
2. Run `npm run check`. The tests find the new course by themselves.
3. Look at the pages at phone and laptop size, and update this file.

After that, take the subjects in the order in `content/programme.yaml`.
