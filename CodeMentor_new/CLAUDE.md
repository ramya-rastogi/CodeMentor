# CLAUDE.md

**Read `AGENTS.md` first — it is the shared source of truth** for requirements, architecture, status checklist, protected files, known issues and the phase log.

Claude-specific reminders:
- Do not mark a feature complete until it has been built *and* tested; record evidence in `AGENTS.md` §5.
- `src/CodeMentor.Core/**` and its tests are verified — extend, don't rewrite. Run `dotnet run --project tests/CodeMentor.Core.Tests` before and after touching Core.
- When Claude's sandbox lacks NuGet access, say so in `AGENTS.md` §7 rather than implying code was compiled.
- Update `AGENTS.md` §5, §7, §8, §9 at the end of every phase so another agent can continue without this conversation.
