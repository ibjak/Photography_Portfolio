# Ivan Badanjak Photography

A documentary photography portfolio built with Next.js, React, TypeScript, and Tailwind CSS.

## Local development

Use the Node.js version configured for the deployment environment, then install the locked dependencies and start the development server:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quality checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Regression tests

After `npm ci`, install the Chromium test browser once per machine (and again
after updating Playwright):

```bash
npx playwright install chromium --only-shell
npm test
```

`npm test` checks the photo manifest, builds the site and runs Playwright on
`127.0.0.1:3177`. Keep that port free and stop any other production preview
using this checkout's `.next` build before testing. The test server stops
automatically. No deployment or live domain is involved.

The suite checks public image delivery and metadata, layout at four widths,
keyboard and touch navigation, shared photo links, reduced motion and Jaima's
wall. It compares rendered images with the sequence in `src/lib/portfolio.ts`,
so intentional edits to that file become the new reference. Review the
sequence and the wording of descriptions separately when editing content.

To rerun one test against the most recent build, use
`npx playwright test -g "Jaima changes"`. Failure screenshots are local to
`test-results/` and can contain photographs. Keep them private.

## Adding photographs

1. Put JPEG exports in an album folder inside `Photo Gallery/` at the project root, alongside `src/`. Keep source photographs out of `public/`.
2. Add the selected filenames to the gallery in `src/lib/portfolio.ts` in the desired order. A file in the folder alone is not published by the website.
3. Run `npm run photos` after adding or replacing exports, or restart `npm run dev`. Include the source files and regenerated manifest with the gallery change.

`npm run photos` writes `/photos/<hash>.jpg` only for the gallery selection. Exports up to 2560px keep their compressed image data untouched; larger ones get a 2560px copy. Web copies preserve orientation, colour profiles, author, copyright and published captions. They omit camera and location metadata. Replacing an export changes its URL without changing the album link. The originals are still tracked by Git. Anyone with repository access can read them, including old versions from history.

## Photograph descriptions

Add approved alternative text to `src/lib/photoDescriptions.json`. Use the exact path inside `Photo Gallery/` as the key (including spaces and capitalization, as in `src/lib/photoManifest.ts`). Use a short description of what distinguishes the frame as the value. Leave unreviewed entries out. Descriptions are public and follow the file when its position changes.

The site uses that text for images and link previews, then falls back to the embedded caption, then the existing gallery description or numbered label. A separate description does not change the Lightroom caption shown under the photograph. Check the description again after replacing an export under the same name.

## Project structure

- `src/app/` contains routes, metadata, global styles, the sitemap, and robots rules.
- `src/components/` contains the portfolio shell, navigation, homepage slideshow, and gallery layouts.
- `src/lib/portfolio.ts` is the canonical source for project copy, routes, image order, and Jaima wall placement.
- `src/lib/photoManifest.ts` is generated from the photograph files by `npm run photos`; it holds their sizes and any caption written in Lightroom. `npm run dev` and `npm run build` refresh it automatically.
- `Photo Gallery/` contains the original portfolio photographs. `npm run photos` writes the selected web copies to `public/photos/`, which is not in Git.

Read `AGENTS.md` before making changes. Photograph order, aspect ratios, editorial meaning, and Jaima wall coordinates must be preserved unless a change is explicitly approved.
