# Portfolio

The personal site of Arvind Singh Rawat. It is built with [Astro](https://astro.build) and served as static files from GitHub Pages.

## Change the content

All of the text is in `src/content`. You can edit these files on GitHub without installing anything. A mistake stops the build and names the field, so a broken page is never published.

| File | What it changes |
| --- | --- |
| `site.yaml` | Name, role, search description and profile links |
| `story.yaml` | The opening scene |
| `work/*.yaml` | Case studies, one file each. `post` links one to the post that tells its full story |
| `about.yaml` | Introduction, career path and an optional recommendation |
| `skills.yaml` | Skills, certifications and awards |
| `writing.yaml` | The blog's title, and posts that are planned |
| `contact.yaml` | The closing line, and the sentence under it |
| `analytics.yaml` | The Google Analytics measurement ID, and the words that ask visitors for permission and whether they liked a post |
| `blog/` | Blog posts, one folder each |

### Renew a certification

In `skills.yaml`, each certification has `until`, the last month it is valid, such as `until: 2027-03`. It leaves the site by itself after that month, because the site is built again on the first of every month. After renewing it, change the month. An award has `when` instead, in any words.

GitHub stops monthly builds after 60 days without a change to the repository, and sends an email first. Any merge also removes what has expired, and "Enable workflow" under Actions starts the monthly builds again.

### Add a post

Each post is a folder in `src/content/blog` with its text in `index.md` and its pictures beside it. On GitHub:

1. In `src/content/blog`, choose "Add file", then "Create new file", and name it `my-post/index.md`. Use lowercase letters and hyphens, because the folder's name becomes the address of the post.
2. Start with these lines, then write the post below them in Markdown:

   ```yaml
   ---
   title: The title
   description: One sentence, up to 200 characters.
   date: 2026-12-31
   kind: technical # or personal
   tags: [Java, Architecture]
   draft: true # remove this line to publish
   ---
   ```

3. Commit to a new branch and open a pull request.
4. For pictures, open the new folder on that branch and choose "Add file", then "Upload files". Name them in the text as `![What the picture shows](./photo.jpg)`.

Merging publishes the post. The blog lists every post, newest first, and visitors can show one kind once there are published posts of both. Use JPEG or PNG pictures. The site makes smaller copies without hidden details such as the location, but the originals are public here, so turn location off before you upload.

Tags are optional: `tags: [Observability, Java]`. Each is shown as a pill that starts with a capital, and its name decides its colour, so a tag looks the same on every post. The colours are in `src/lib/content/tags.ts`.

For a diagram, write a `mermaid` block, as in `getting-five-teams-to-adopt-distributed-tracing/index.mdx`. It is drawn while the site is built, so visitors do not download Mermaid. It needs a line `accDescr:` that says what it shows, and `accTitle:` adds a caption. Flowcharts, sequence, state, class and entity diagrams work. Diagrams that run from top to bottom, with short labels, are easiest to read on a phone.

Drafts are never published, but `npm run dev` shows them. This repository is public, so anyone can read a draft here. For a post with code, a diagram and a drawing to copy from, see `getting-five-teams-to-adopt-distributed-tracing/index.mdx`. A post that needs a drawing from the site must be an `.mdx` file.

### See who visits

Visits are counted with Google Analytics, through a Firebase project. Put the project's measurement ID in `analytics.yaml` to turn it on, or remove it to turn it off. The ID is public, because every visitor's browser needs it.

Visitors are asked once, when they first scroll. Nothing is sent to Google before they allow it, and a link at the end of each page lets them change their mind. These visits are never counted: those that say no or do not answer, those with JavaScript turned off, and those from browsers that send Global Privacy Control.

| Event | Meaning |
| --- | --- |
| `page_view` | A page was opened |
| `section_view` | A section was in view for a second |
| `section_read` | The visitor reached the end of a section, and spent at least half of an ordinary reading time on it |
| `part_view`, `part_read` | The same as the two above, for one part of a post. A part starts at each `##` heading |
| `post_like`, `post_dislike` | The visitor answered "Did you like this post?" |
| `post_dislike_reason` | The visitor chose what was wrong with it |
| `post_share` | The visitor used a way to share at the end of a post |
| `profile_open` | The visitor opened LinkedIn or GitHub from the contact section |

Sections that were seen but not read were skimmed. The dimension "Content ID" has the section's name: `introduction`, `work-` and the file name of a case study, `about`, `skills`, `writing`, `contact`, or `post-` and the folder name of a post. "Content type" adds the detail: the number and heading of a part, the reason, or the way of sharing. For `profile_open`, "Content ID" has the profile. The rules for seen and read are in `src/lib/analytics/reading.ts`.

The question about a post is at its end, and each browser can answer it once. A visitor who has not chosen yet is asked for permission first, and the answer is sent only if they allow it. Visitors who said no do not see the question. Its words and the reasons are in `analytics.yaml`.

The light version is counted too, but without Google's script, which is larger than that whole page. `src/client/light-google.ts` sends the same events to the same address in about 1 KB. Google does not document or support this, so it could stop working without notice. The dimension "Content group" tells the versions apart: `Light version` or `Full version`, whichever the page opened in. If `Light version` disappears from the reports, look there first.

#### Reports to make once

In Google Analytics, choose Explore, then a blank exploration. Every report uses the metric "Total users" as its value, which counts people and not events. Make one tab for each:

| Tab | Rows | Columns | Filter |
| --- | --- | --- | --- |
| Posts | Content ID | Event name | Content ID begins with `post-`, and Event name does not begin with `part_` |
| Where readers stop | Content ID, Content type | Event name | Event name begins with `part_` |
| Why not | Content ID, Content type | | Event name is exactly `post_dislike_reason` |
| Who shares | Content ID, Content type | | Event name is exactly `post_share` |
| Where from | Session source / medium, Session campaign | Event name | None |
| Light or full | Content group | Event name | None |
| What leads to a profile | Landing page | Content ID | Event name is exactly `profile_open` |

Then open Admin, "Data retention", and choose 14 months for event data. With 2 months, explorations cannot look back further than that.

Answer "No thanks" on your own devices, so that your visits do not count.

#### Links that say where a reader came from

Add a note to the end of any link before you share it. Google Analytics reads it without any setup:

| Shared in | Add |
| --- | --- |
| A LinkedIn post or profile | `?utm_source=linkedin&utm_medium=social` |
| A mail from Gmail | `?utm_source=gmail&utm_medium=email` |
| A résumé | `?utm_source=resume&utm_medium=pdf` |
| One company or group | Any of these, followed by `&utm_campaign=` and a code, such as `application-1` |

Use lowercase letters, because `LinkedIn` and `linkedin` are counted apart. Never put a person's name or email address in a link, which Google's rules forbid. Keep your own list of what each code stands for. Google Search is recognised without a note.

The links at the end of a post carry their own note, with `share` as the medium, so readers that others bring are counted apart from those you bring. Who shared a post is not known.

#### What to do with a post

In the tab "Posts", `section_view` is the people who started the post and `section_read` is those who finished it. Compare posts with each other, over the same number of days since each was published. These limits are a place to start, not a standard:

| What you see | What it means | What to do |
| --- | --- | --- |
| Fewer than 30 people started it | Too early to judge the post. Few people found it | Share it, or try another title |
| Most leave in part 1 or 2 | The opening does not keep what the title promised | Rewrite the opening or the title |
| Most leave at the same later part | That part is too long or too hard | Shorten or split that part |
| People see a part but do not read it | They skim it | Cut it, or move its point to the first sentence |
| Finished, but more dislikes than likes | The content disappoints | Read "Why not", and fix that |
| Finished and liked, or it leads to a profile | It works | Write more on that subject |
| 30 or more started it, few finish it, few like it, and a rewrite did not help | It is not interesting to your readers | Drop it: set `draft: true` |

Few people answer the question, so do not drop a post because of one or two dislikes. The same tables work for the home page: a section that many see and few read is the one to shorten.

## Run it

You need Node 22.12 or later.

```sh
npm install
npm run dev
```

## Checks

Every pull request runs all of these. The site is published from `main` only when they pass.

| Command | What it checks |
| --- | --- |
| `npm run check` | Types and content |
| `npm run test:coverage` | Unit tests, with at least 85% coverage |
| `npm run test:integration` | The built site: links, drafts, search files, and the light version's 50 KB limit |
| `npm run test:mutation` | Mutation tests with Stryker, with a score of at least 90% |
| `npm run test:e2e` | Layout, behaviour and accessibility in a browser at eight screen sizes, and in Safari's engine at two (Safari's engine runs on GitHub only, unless you run `npx playwright install webkit`) |

`overrides` in `package.json` holds newer versions of packages that Astro and Stryker bring in, where the versions they ask for have known vulnerabilities. Remove an entry once `npm audit` is clean without it.

The tests read their expected text from `src/content`, so rewording the site or adding a post never fails them.

The drawings in `tests/unit/drawings` are the approved ones. After changing a drawing on purpose, look at the new version and run `npm test -- -u`.

## How it is organised

- `src/lib` has the logic, with no access to the page: the isometric drawings, the opening story, the travelling request, content rules and search files.
- `src/client` connects that logic to the browser.
- `src/components`, `src/layouts` and `src/pages` are the markup and styles.

Pages are built as the light version, which works without JavaScript. A short script in the page head switches capable devices to the full version before anything is shown. These keep the light version:

- Data saver, a slow connection, or 2 GB of memory or less. Only Chrome and browsers built on it report these; Safari and Firefox do not.
- A slow first load, in every browser: the page head taking more than 2.5 seconds to arrive, or the page taking more than 6 seconds to be ready.
- A very small screen, such as a desktop window at 400% zoom.
- Printing.
- A script that fails to load.

Visitors can switch either way, and their choice is remembered. The limits are in `src/lib/site/light-version.ts`.

Styles are rewritten at build time for browsers from 2022 onwards.

A post's date is written as `date: 2026-12-27`. The build stops if it is missing or in another form. A post can name its own picture for link previews with `picture: previews/name.png`, a 1200 by 630 file in `public`. Without one, the shared picture is used.

After each publish, Lighthouse checks the home page and the blog on the live site, on mobile and desktop. The scores are on the run's page under Actions. If one drops below its limit, the run fails and GitHub emails you, but the site stays published. The limits are in `scripts/lighthouse.mjs`, which also runs by hand: `node scripts/lighthouse.mjs <address>`.

On GitHub, the files that are published are the same files that the integration tests checked.

After changing the opening, run `npm run build`, `npm run preview` and then `node scripts/social-image.mjs` to update the picture shown when the site is shared.
