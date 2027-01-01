---
paths:
  - "src/assets/**"
  - "public/**"
---

# Asset rules

The `optimise-images` skill does this work; these are the limits it enforces.

1. Names are lowercase kebab-case, folders too. Imports match the file name exactly (Linux builds).
2. Raster images at most 1920 px wide. Photos as JPG (quality about 80), screenshots and UI as WebP.
3. SVG only for real vector art (logos, icons, simple illustrations). An SVG that wraps a PNG or JPG,
   or is over 200 KB, must be exported as WebP instead.
4. Videos under 3 MB and 1280 px wide; `preload="none"` and no autoplay for large clips.
5. `git add` every new asset before `pnpm run verify`.
6. Do not delete an asset until `git grep` shows no imports or `public/` path references to it.
7. `public/45be46018cfb4fbfaa7b29ae0d0764f8.txt` is the IndexNow key file. Never rename, edit or delete it.
8. `public/_headers` and `public/robots.txt` affect production caching and crawling. Change them only
   when the task asks, and say so in the report.
