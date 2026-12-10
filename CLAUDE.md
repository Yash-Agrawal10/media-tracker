# Media Tracker

A personal app for tracking the media I consume.

## Agent Workflow
- One concern per change. Stop after each change so I can review it.
- Don't touch unrelated code, even to tidy it. Propose that as a separate change.
- Large scale, long term planning in conversation is good. Implementation goes step by step.
- Never commit. I make all commits myself.
- Run `npm test` and `npm run check` before calling a change done, and add or update tests for changed logic.
- Ask before major architectural decisions, and state any smaller scale decisions. Never silently make any decisions.
- Keep explanations short and concise. Too much text or information is overwhelming.

## Code Style
- Simple, short, modular. Readability over cleverness.
- Small files and functions, each with one clear job.
- Minimal dependencies. Each one must justify itself.
- No speculative abstractions or features "for later".
- Comments explain why, not what. Don't overcomment.
- Comments on declarations and type fields are doc comments (`/** */`, or `<!-- @component -->` atop a Svelte component), so they show on hover. Use `//` inside functions and for file or section notes.
- Avoid framework magic. I like knowing what code does by reading it.

## Files
- Keep the layout self explanatory and clear. Don't add random config and other files unless necessary.
- `DECISIONS.md` records project decisions (context, decision, why). Read it
  before proposing architectural changes. Add an entry when one is made. Keep it short, concise, and manageable.
- `TODO.md` tracks planned and deferred work. Update it when something is deferred or done.
- Keep this `CLAUDE.md` file short. Update it when how we work changes.

## Claude Setup
- Playwright MCP (`.mcp.json`, pinned, headless) lets Claude open the running app (`npm run dev`), click through it and take screenshots. Use it to check UI changes.
- The Svelte MCP (`.mcp.json`, pinned, local) has the current Svelte and SvelteKit docs. Run its `svelte-autofixer` on every component Claude writes or changes.
- The Impeccable design skill (`.claude/skills/impeccable`, commit `ea6c368` of pbakaus/impeccable) guides UI work, e.g. `/impeccable critique`. Only its text is installed: skip steps that need its `scripts/` launcher (hooks, live mode, `shot`) and use Playwright instead.
- Update a pinned tool deliberately, reading what changed first.
