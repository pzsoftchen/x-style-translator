# x-style-translator

## Project map

- Language: javascript
- Package manager: npm
- Source directories: src, tests
- Authored agent configuration: `.agents/`
- Generated Claude Code configuration: `.claude/`

## Commands

- Test: `npm test`
- Check: `npm run check`
- Release check: `npm run release:check`

## DAB rules

- `AGENTS.md` and `.agents/` are the only authored agent configuration.
- `.claude/` is generated. Do not edit it by hand; run `dab normalize`.
- Use the pinned DAB CLI for checks: `npx --yes @saydone/dab@0.2.4 ...` (or `dab` when the local toolchain matches).
- Run `npx --yes @saydone/dab@0.2.4 detect --json` before changing configuration or behavior.
- Record durable decisions under `.agents/notes/{lifecycle}/{class}/` in the same change; use `dab-decision-notes`.

## Working agreement

1. Read the relevant skill before starting.
2. For non-trivial features, design and write a failing test before implementation; for docs/config-only changes explain why TDD is not applicable.
3. Run `npm test` and `npm run check` and report the exact results.
4. Run `node scripts/dab-check.mjs --strict` and `npx --yes @saydone/dab@0.2.4 notes verify --json` before handoff; run `npm run release:check` for release-related changes.
5. Record durable decisions in `.agents/notes/{lifecycle}/{class}/` in the same change and update architecture/README docs for user-facing behavior changes.
6. Request a review before handoff when the change is non-trivial.

## Documentation

- [docs/AGENTS.md](docs/AGENTS.md)
- [docs/architecture.md](docs/architecture.md)
