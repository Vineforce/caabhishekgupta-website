---
name: optimise-images
description: Add, convert, or compress images for caabhishekgupta.com within Cloudflare Pages and Astro build-safety limits.
---

# Optimise images

1. Place source images used in templates under `src/assets/` in lowercase kebab-case folders and filenames, and render with Astro's `<Image>` component.
2. Place static public assets (favicons, OG images) in `public/` in lowercase kebab-case.
3. Keep photos <= 1920 px wide (JPG or WebP); use SVG only for vector logos and icons.
4. Never wrap a raster PNG/JPG inside an SVG file.
5. Stage new image files with `git add` and run `pnpm run verify` to confirm exact filename case on Linux.
