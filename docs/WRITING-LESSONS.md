# Writing a new course

Everything taught in the site is in `content/`, as YAML text. Copy the shape of `content/courses/metacognition/`:

| File | Holds |
| --- | --- |
| `course.yaml` | Title, introduction and the reading plan for the book |
| `week-1.yaml` to `week-3.yaml` | The lessons, seven a week |
| `companion.yaml` | For each lesson: a worked example, the words used, and a plain summary |

Lessons use ids, such as `m1-baseline`. **Never change an id once it has been used.** Saved answers are attached to it.

## Kinds of step

| `type` | Use it for |
| --- | --- |
| `attempt` | A question to answer in writing or by voice. Can have `hints`, `model`, `checks`, `options`, `confidence` |
| `reading` | Teaching text, with `sources` |
| `text` | A passage from an original work. Public domain only |
| `table` | Results or figures |
| `debate` | A claim and at least two challenges |
| `calibration` | A confidence quiz from `calibration.yaml` |
| `simulation` | The self-estimate simulation. It's specific to Metacognition |
| `compare` | An old answer beside a new one |

`depth: 10`, `30` or `60` is the shortest session in which a step appears. Leave it out for the essential steps.

## Rules that keep the quality up

1. **Question first.** The student commits to an answer before the teaching.
2. **Teach fully on the page.** Someone who opens no link must still understand it.
3. **Plain words.** Define each technical term the first time and list it in `companion.yaml`.
4. **Every factual claim needs a source you have opened.** Add it to `sources.yaml` with the date you checked it. If the evidence is disputed, say so.
5. **Label invented examples** as invented.
6. **Don't copy modern books or papers.** Explain them in your own words and link.
7. **End the week by returning to its first question.**
8. Refer to "day 2", never to a weekday.

Run `npm test` after editing. It checks the structure, that every link between lessons and sources exists, and that each lesson is complete.

## Adding a second course

At the moment `src/lib/curriculum.ts` loads one course. Adding the next means loading its files there, and letting Study and Today choose the current course. That is the first job in [PROGRESS.md](../PROGRESS.md).
