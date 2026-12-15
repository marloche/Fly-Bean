# Fly-Bean (repo)

This project's notes, decisions, and rules live in my Obsidian vault. Read these before working. Claude Code loads them automatically; other tools should open them.

@C:/ObsidianVault/CLAUDE.md
@C:/ObsidianVault/10-Projects/Apps/CLAUDE.md
@C:/ObsidianVault/10-Projects/Apps/Fly-Bean/CLAUDE.md

Inside this repo, the vault's folder and naming rules don't apply, but its safety rules and my preferences do. Record decisions in `C:/ObsidianVault/10-Projects/Apps/Fly-Bean/Fly-Bean-Log.md`.

## Repo specifics
- Language / framework: React + TypeScript + Vite
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test` (Vitest)
- Lint / format: type-check runs in `npm run build`
- Dev server in the Claude browser pane: the `fly-bean` entry in the vault's `.claude/launch.json` (port 5185)
- Data: `src/data/program-facts.json`, `sweet-spots.json`, `airports.json` (see README)
- Release / deploy: push to `main` → GitHub Actions → Pages (always needs my OK)

## Conventions
- Code style: match Penny-Pig and Munch-Meter; logic in `src/logic/` with unit tests, no network calls in tests.
- Branches and commits: small commits on `main` until the first deploy; feature branches after.

<!-- Setup: this assumes the vault is at C:/ObsidianVault. If it moves,
     update the paths above to match.
     The first time Claude Code sees these imports, it asks you to approve them. -->
