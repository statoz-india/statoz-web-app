# StatOz web app

Next.js 16.4 (App Router, Turbopack), React 19.3, TypeScript strict, Tailwind 4, zod 4, Zustand.
Full folder guide: docs/technical/folder-structure.md

## Commands

- `npm run dev`: dev server. The port is in `.next/dev/lock`.
- `npx tsc --noEmit`: type-check.
- `npm run lint`: ESLint.
- `npm run build`: production build. Run it before calling a change done.

The first `next dev` or `next build` can exit 1 because of the security-advisory reminder. Run it again.

## Next.js

- Read the guide in `node_modules/next/dist/docs/` before using a Next.js API. Don't rely on memory.
- Server Components are the default. Add `"use client"` only to files that need state, effects or browser APIs, and keep it as low in the tree as possible.
- `cacheComponents` is on. Wrap anything that reads request data (`searchParams`, `cookies()`, `headers()`) in `<Suspense>`.
- `params` and `searchParams` are Promises in pages and layouts. Await them.
- Use `next/link` for internal links, `next/image` for images and `next/font` for fonts.
- Don't edit anything in `.next/`. If its generated types go stale after a route is deleted, remove `.next/dev/types`.
- Don't change the route structure (moving pages, adding route groups or layouts) unless asked. The nav shell lives in `src/app/layout.tsx`.

## Folders

Imports flow one way: `app → features → lib / hooks / core → config / styles / utils`.

- `src/app/`: routes only. Pages are thin and render a screen from a feature.
- `src/features/<name>/`: one feature's screens, components and `adapters.ts`. Its API hooks go in `data/<name>.data.ts`. A feature never imports from another feature.
- `src/core/`: the API layer (`core/api`), API models (`core/models`) and env. Import it from `@/core`.
- `src/lib/`: shared UI (`ui/`, `layout/`, `screens/`, `icons/`). It must not import from `features`.
- `src/hooks/`: shared hooks, including `useResource`.
- `src/config/`: app constants (sports, image paths). `src/styles/`: design tokens. `src/utils/`: pure helpers.

Use the `@/` alias for imports across folders, and relative imports inside a feature.

## API and data

- Every endpoint path lives in `core/api/endpoints.ts`.
- Every call goes through `unauthenticatedFetch` or `authenticatedFetch` (`core/api/client.ts`) with a zod schema, and returns the API's response as-is (`ApiResult`). Nothing else calls `fetch` against the API.
- Models are written schema first: `export const xSchema = z.object(...)` and `export type X = z.infer<typeof xSchema>`. Use `listOf()` for lists.
- The public API allows 60 requests per minute per IP. Don't poll it or call it in loops while testing.
- Call the API from the browser, per visitor, and cache the result with `useResource` so it's loaded once and reused. Don't fetch API data on the server or use `"use cache"` for it.

## Code style

- Files are camelCase and folders are kebab-case. Components are PascalCase named exports. No default exports, except where Next.js requires them (`page`, `layout` and similar).
- Use Tailwind classes. Use a CSS module only when Tailwind can't express it. Take colours, spacing and type from `src/styles` tokens, never hard-coded values.
- Image paths come from `@/config/images`, never as string literals. ESLint enforces this.
- No `any`. Use `unknown` and narrow it.
- Keep comments short and explain why, not what.
- Don't read or print `.env` files.
- Never edit docs/technical/ folder. Read it, but leave changes to it to the user.
- Whatever is asked to do, just do that, never take decisions on your own and always ask whenever you are in a confusion.
- Always give the best suggestions whenever I ask something, don't just agree to me blindly.
- Never edit this file `.claude/CLAUDE.md` & `AGENTS.md` without asking first.
- Don't touch any file unnecessarily for making any changes that is not related to the given instructions
- Never run a formatter (`npm run format`, `npx prettier --write` or any other) unless asked.
- Whenever creating a css file add it in the css folder of that level.
- When removing a wrapper element, check every style that relied on it.
- Check layout changes at both phone and desktop width before calling them done.
- Write minimal, clean, and efficient code without unnecessary complexity.
- If by any chance, the user misses selecting the options of the questions you asked, ask them again, never take any decisions on your own in any condition.
- Whenever creating a sample data always create a sampleData.ts file and add in those.
- Never use any mongo id in navigation or url

## Before finishing a change

1. `npx tsc --noEmit` passes.
2. `npm run lint` shows no errors.
3. `npm run build` passes for structural changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
