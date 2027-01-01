# HUSHWAVE

HUSHWAVE is an Instagram slide studio for shy electronic artists. It turns a track into five slides, or lets you use your own images and sound. Add cover art, pick 4:5, 9:16 or 1:1, edit or copy the caption and each slide's alt text, follow the posting checklist, share a slide, download one ZIP, or make a vertical Reel video (MP4). Files stay in the browser. The studio remembers your artist name, handle, quiet line, palette and size between visits. A Reel is 1080 × 1920: the 5 auto slides use up to 15 seconds of your track, and your own slides show for 3 seconds each with their own sound.

Live site: https://luffylee14.github.io/hushwave/

## Source files

The readable source is in `src/`:

- `index.html` – page structure and text
- `styles.css` – layout and visual style
- `render.js` – slide drawing for all three sizes and cover art
- `app.js` – upload, controls, post text helper, share and download logic
- `zip.js` – ZIP file writer
- `favicon.svg` – site icon
- `server.ts` – small local preview server

## Rebuild and publish

You need [Bun](https://bun.sh). No extra packages are needed.

1. Edit the files in `src/`.
2. To preview the readable source, run `bun run dev` and open `http://127.0.0.1:4173`.
3. To rebuild the files GitHub Pages serves, run `bun run build`. This makes the code smaller and rewrites root `index.html` and `site.bin.0` to `site.bin.23`. The root `index.html` is a small loader. The `site.bin.*` files store the packed page as text.
4. Commit the changes in `src/`, plus the rebuilt root `index.html` and `site.bin.*` files. GitHub Pages publishes the root of `main` automatically.

The built page is self-contained: CSS, JS and the icon sit inside one HTML file. Fonts still load from Google Fonts.

The root `package.json` holds the `dev` and `build` commands. The build script is `scripts/build-site.mjs`.
