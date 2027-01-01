---
name: update-content
description: Update practice copy, service descriptions, FAQs, or contact details in caabhishekgupta.com while keeping SEO, AEO, and GEO synchronized.
---

# Update content

1. **Locate the source of truth** under `src/data/`:
   - `src/data/site.ts`: practice name, email, phone, office location, navigation.
   - `src/data/home.ts`: hero, practice pillars, highlights, FAQs, CTA.
   - `src/data/services.ts`: practice areas and service bullet points.
2. **Maintain factual & ICAI accuracy**:
   - Do not invent client names, numbers, awards, or guaranteed tax outcomes.
   - Keep copy concise, accurate, and aligned with Indian tax and corporate law.
3. **Check SEO/AEO/GEO impact**:
   - Confirm title <= 60 chars and description 70-160 chars.
   - Verify `/llms.txt` and `/llms-full.txt` reflect the updated data cleanly.
4. **Verify**: Run `release-checks` before opening a PR.
