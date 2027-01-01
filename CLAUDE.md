# Claude Code configuration

@AGENTS.md

**Never push directly to `main` and never merge any PR.** Work on a branch and open a PR; a person
reviews and merges it.

Claude Code specifics:

- Path-scoped rules live in `.claude/rules/` and load when you work on matching files.
- Skills live in `.claude/skills/<name>/SKILL.md`; subagents live in `.claude/agents/`.
  The index of both is in `AGENTS.md` under "AI tooling: skills and agents".
- `.claude/settings.json` blocks pushes to `main`, force pushes and reading `.env` files.
  Do not work around those blocks; ask the user instead.
