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

## DAB rules

- `AGENTS.md` and `.agents/` are the only authored agent configuration.
- `.claude/` is generated. Do not edit it by hand; run `dab normalize`.
- Run `dab detect` before handing off configuration changes.
- Record durable decisions under `.agents/notes/{lifecycle}/{class}/`; use the `dab-decision-notes` skill.

## Working agreement

1. Read the relevant skill before starting.
2. Write a failing test before implementation.
3. Run the test command above and report the exact result.
4. Run `dab detect` before handing off configuration changes.
5. Update project documentation when a user-facing behavior changes.

## Documentation

- [docs/AGENTS.md](docs/AGENTS.md)
- [docs/architecture.md](docs/architecture.md)
