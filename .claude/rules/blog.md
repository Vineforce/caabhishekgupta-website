---
paths:
  - "src/content/**"
  - "src/data/**"
---

# Practice Content & Blog Rules

1. Keep all practice copy, services, FAQs, and contact details in `src/data/` rather than hardcoding in `.astro` templates.
2. Follow ICAI professional guidelines: no misleading claims, no guaranteed tax outcomes, no fabricated client names or testimonials.
3. Write in clear, plain English suitable for Indian businesses, startups, and individual taxpayers.
4. Keep titles <= 60 characters and meta descriptions between 70 and 160 characters.
5. Every new service or FAQ added to `src/data/services.ts` or `src/data/home.ts` automatically updates `/llms.txt` and `/llms-full.txt` (GEO) and JSON-LD (AEO).
