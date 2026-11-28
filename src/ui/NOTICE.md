# Third-party notice — src/ui

Files in this directory are vendored from **Circle** by lndev-ui (Leonel NGOYA),
https://github.com/ln-dev7/circle, commit `b0ba7ddcc3d0f4c16092236ca6a01b56c0614810` (2026-09-04),
licensed under the MIT License. They are shadcn/ui (new-york, Radix) generated components.

Copied on 2026-11-28 into `src/ui/` plus `src/lib/cn.ts` and `src/lib/use-mobile.ts`.

## Modifications
- Import paths: `@/lib/utils` → `@/lib/cn`, `@/hooks/use-mobile` → `@/lib/use-mobile`, `@/components/ui/*` → `@/ui/*`.
- Removed `'use client'` directives (Vite SPA, no RSC).
- `sonner.tsx`: `next-themes` dependency replaced by reading `html[data-theme]`.
- `cn.ts`: LexoRank re-export dropped.
- `command.tsx`: `CommandDialog` sr-only header moved inside `DialogContent` (Radix requires the title within content for the dialog's accessible name).
- `checkbox.tsx`: hard-coded `violet-500`/`text-white` replaced by `accent-primary` tokens. `dialog.tsx`, `sheet.tsx`, `alert-dialog.tsx`: `bg-black/50|80` scrim replaced by `bg-overlay` token.
- Visual values are supplied through CSS variables defined in `src/design/tokens.css`; class strings are otherwise unchanged.

## MIT License

Copyright (c) 2025 lndev-ui | Circle Template

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
