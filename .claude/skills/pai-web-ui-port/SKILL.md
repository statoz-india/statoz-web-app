---
name: pai-web-ui-port
description: Use whenever the user asks to copy, port, bring over, or copy-and-update a UI (screen, component, section, page) "from the folder" or from the other/old app. The source is always /Users/kshitiz/Desktop/statoz/statoz-next-sports-web; the copy is adapted to this app's conventions.
---

# Port a UI from statoz-next-sports-web

## Source

Always copy from `/Users/kshitiz/Desktop/statoz/statoz-next-sports-web`.
Never pick another folder. If the requested UI can't be found there, or more than one candidate matches, ask the user which one before going further.

## Steps

1. Find the UI in the source folder and read every file it depends on (components, styles, hooks, models, assets).
2. If it's unclear which parts to bring over, where it should live here, or what it should connect to, ask first.
3. Copy it into this app and adapt it to `AGENTS.md`:
   - Place it in `src/features/<name>/` (screens, components, `adapters.ts`, `data/<name>.data.ts`), or `src/lib/` if it's shared UI. Pages in `src/app/` stay thin.
   - Tailwind classes with tokens from `src/styles`; no hard-coded colours, spacing or type. CSS modules only when Tailwind can't express it, placed in the `css` folder at that level.
   - Image paths from `@/config/images`; add missing ones there.
   - API calls through `core/api` (`endpoints.ts`, `unauthenticatedFetch`/`authenticatedFetch`, zod schema-first models, `useResource`). No direct `fetch`.
   - camelCase files, kebab-case folders, PascalCase named exports, no default exports except where Next.js requires them, no `any`.
   - `"use client"` only where needed, as low in the tree as possible.
   - Sample data goes in a `sampleData.ts` file.
   - No mongo ids in navigation or URLs.
4. Don't change route structure, and don't touch files unrelated to the port.
5. Check the result at phone and desktop width.
6. Run `npx tsc --noEmit`, `npm run lint`, and `npm run build` for structural changes.
7. Tell the user what was copied, what was changed to fit this app, and anything left out.
