# Portfolio

The personal site of Arvind Singh Rawat. It is built with [Astro](https://astro.build) and served as static files from GitHub Pages.

## Change the content

All of the text is in `src/content`. You can edit these files on GitHub without installing anything. A mistake stops the build and names the field, so a broken page is never published.

| File | What it changes |
| --- | --- |
| `site.yaml` | Name, role, search description and profile links |
| `story.yaml` | The opening scene |
| `work/*.yaml` | Case studies, one file each |
| `about.yaml` | Introduction, career path and an optional recommendation |
| `skills.yaml` | Skills, certifications and awards |
| `writing.yaml` | The blog's title, and posts that are planned |
| `contact.yaml` | The closing line |
| `blog/*.mdx` | Blog posts |

To add a post, copy `blog/a-queue-is-a-promise.mdx`, give the file a new name in lowercase letters and hyphens, and remove `draft: true`. The file name becomes the address of the post. Drafts are never published, but `npm run dev` shows them. This repository is public, so anyone can read a draft here.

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
