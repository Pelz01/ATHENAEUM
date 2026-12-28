# Writing a new course

Everything taught in the site is in `content/`, as YAML text. Copy the shape of `content/courses/metacognition/`:

| File | Holds |
| --- | --- |
| `course.yaml` | Title, introduction, the name and question of each week, and the book |
| `notes/<lesson id>.yaml` | One lesson each, seven a week |

**Never change a lesson's id once it has been used.** Saved progress is attached to it.

## What a lesson file holds

| Key | What it is |
| --- | --- |
| `id`, `week`, `day`, `title` | Where it belongs |
| `question`, `why` | The question at the top, and two or three sentences on why it matters |
| `minutes` | Reading time at 200 words a minute. `npm test` checks it against the real length |
| `parts` | The teaching. Each part has a `title` and a `body`, and may have a `table`, a `figure`, and text that comes `after` them |
| `plain`, `terms` | A short summary, and each new word in plain language |
| `questions` | Two to six, with answers. They're folded away until the reader opens them |
| `recall` | Questions that come back on later days |
| `sources` | Ids from `content/sources.yaml` |

Text can use paragraphs, `- ` and `1. ` lists, `>` quotations, `**bold**` and `*italic*`. Drawings are in `src/ui/Figures.tsx`. A new one also needs its name in `src/lib/content.ts`.

## Rules that keep the quality up

1. **Notes only.** Never ask the reader to write, record or submit anything. Nothing here could mark it.
2. **Teach first.** Questions come at the end, and are optional.
3. **About 25 minutes of real teaching:** 4,600 words or more. Make a lesson longer with examples, history and explanation, never with padding.
4. **Plain words, from zero.** Explain each technical word the first time.
5. **Teach fully on the page.** Someone who opens no link must still understand it.
6. **Every factual claim needs a source you have opened.** Add it to `sources.yaml` with the date. Say so if you relied on a summary, or if the evidence is disputed.
7. **Label invented people and numbers** as invented.
8. **Don't copy modern books or papers.** Explain them in your own words and link. Only public-domain passages are printed at length.

Run `npm test` after editing.

## Adding a course

1. Name the folder after the subject's id in `content/programme.yaml`, for example `content/courses/game-theory/`.
2. Write `course.yaml` and 21 lessons. Start the lesson ids with a short prefix of their own, as `st-` does for statistics.
3. Add the sources to `content/sources.yaml`.

Nothing in the program needs changing. The course appears in Courses, follows the course before it on the first page, and is picked up by all the tests.
