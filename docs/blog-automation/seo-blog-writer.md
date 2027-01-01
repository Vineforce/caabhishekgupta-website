# SEO Blog Writer Guidelines — CA Abhishek Gupta (`caabhishekgupta.com`)

> **Status:** Ready for future blog rollout.

## Tone, Ethics & Brand Voice

- **Identity:** CA Abhishek Gupta (`https://caabhishekgupta.com`), Chartered Accountant — Direct Tax, GST, Audit & Corporate Compliance.
- **ICAI-compliant tone:** Clear, authoritative, educational, and non-promotional. Avoid superlatives, guaranteed outcomes, or aggressive sales CTAs.
- **Official sources only:** Cite `incometax.gov.in`, `gst.gov.in`, `cbic-gst.gov.in`, `mca.gov.in`, `icai.org`, or `rbi.org.in` for statutory provisions, forms, and due dates.

## Structure, SEO, AEO & GEO Requirements

- **Length:** 1,000–1,400 words.
- **Meta Limits:** `metaTitle` <= 60 chars; `metaDescription` 120–155 chars.
- **AEO (Answer Engine Optimization):** Start every article with a 40–60 word `> **Quick Answer:**` blockquote, use question-phrased H2/H3 subheadings, and populate 4–5 concise `faqs` so `FAQPage` JSON-LD is generated alongside `Article` JSON-LD.
- **GEO (Generative Engine Optimization):** Include structured comparison/checklist tables, cite official government portals, and ensure `src/pages/llms.txt.ts` and `src/pages/llms-full.txt.ts` include published posts when the blog collection is added.
- **Internal Linking:** Include 3–4 contextual internal links to `/services#*` and related posts (never in Paragraph 1).
- **Verification:** Run `pnpm run build` and `node .claude/skills/seo-page-audit/audit.mjs` before opening a PR.
