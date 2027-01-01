# Social Media Auto-Sharing Setup Guide (Multi-Account Buffer)

> **Status:** Ready for future blog rollout.

Once the blog section is enabled on `https://caabhishekgupta.com`, `.github/workflows/social-share-blog.yml` can be enabled to auto-share newly merged posts via Buffer.

## Multi-Account Variables & Secrets

Configure in **GitHub → Settings → Secrets and variables → Actions**:
1. **Variable:** `BUFFER_ACCOUNTS` (e.g. `DEFAULT`).
2. **Secrets:** `BUFFER_ACCESS_TOKEN` (and optional `BUFFER_PROFILE_IDS`).
