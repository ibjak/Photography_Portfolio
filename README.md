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

## Adding photographs

1. Put JPEG exports in an album folder inside `Photo Gallery/` at the project root, alongside `src/`. Keep source photographs out of `public/`.
2. Add the selected filenames to the gallery in `src/lib/portfolio.ts` in the desired order. A file in the folder alone is not published by the website.
3. Run `npm run photos` after adding or replacing exports, or restart `npm run dev`. Include the source files and regenerated manifest with the gallery change.

The site builds `/photos/<hash>.jpg` only for the gallery selection. Web copies preserve compressed image data, orientation, colour profiles, author, copyright and published captions. They omit camera and location metadata. Replacing an export changes its URL without changing the album link. The originals are still tracked by Git. Anyone with repository access can read them, including old versions from history.

## Photograph descriptions

Add approved alternative text to `src/lib/photoDescriptions.json`. Use the exact path inside `Photo Gallery/` as the key (including spaces and capitalization, as in `src/lib/photoManifest.ts`). Use a short description of what distinguishes the frame as the value. Leave unreviewed entries out. Descriptions are public and follow the file when its position changes.

The site uses that text for images and link previews, then falls back to the embedded caption, then the existing gallery description or numbered label. A separate description does not change the Lightroom caption shown under the photograph. Check the description again after replacing an export under the same name.

## Project structure

- `src/app/` contains routes, metadata, global styles, the sitemap, and robots rules.
- `src/components/` contains the portfolio shell, navigation, homepage slideshow, and gallery layouts.
- `src/lib/portfolio.ts` is the canonical source for project copy, routes, image order, and Jaima wall placement.
- `src/lib/photoManifest.ts` is generated from the photograph files by `npm run photos`; it holds their sizes and any caption written in Lightroom. `npm run dev` and `npm run build` refresh it automatically.
- `Photo Gallery/` contains the original portfolio photographs. `src/app/photos/[name]/route.ts` generates the selected web copies at build time.

Read `AGENTS.md` before making changes. Photograph order, aspect ratios, editorial meaning, and Jaima wall coordinates must be preserved unless a change is explicitly approved.
