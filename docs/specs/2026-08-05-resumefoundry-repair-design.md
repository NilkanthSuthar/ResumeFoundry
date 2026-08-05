# ResumeFoundry — Repair and Polish

**Date:** 2026-08-05
**Status:** Approved

## Problem

ResumeFoundry does not build, and its core workflow has never worked. The
README documents an application that does not exist in the source tree.

Three classes of failure:

1. **Build-breaking.** `src/app/api/history/[id]/version/route.ts` imports
   `next/response` (no such module; it is `next/server`). `src/lib/formatText.ts`
   contains JSX in a `.ts` file, producing 36 TypeScript errors. `next build`
   exits 1.

2. **Missing core.** The UI calls `GET /api/resumes/list`,
   `POST /api/resumes/create`, `GET|PUT /api/resumes/[id]`, and
   `POST /api/resumes/[id]/commit`. None exist. The home screen always lists
   zero resumes, "Create New" throws, and the editor cannot load, save,
   autosave, or commit. Git history holds a single commit, so these routes were
   never written rather than deleted.

3. **Latent bugs in what does exist.** Two competing addressing schemes
   (id-as-filename vs. `.metadata.json` lookup), a diff route whose query
   parameters do not match its caller, binary PDFs served through a
   string-typed API, and an undo/redo stack disconnected from the form it
   claims to control.

## Goals

- `npm run build`, `npm test`, and `npm run lint` all pass.
- Create → edit → autosave → commit → export PDF → view history → restore works
  end to end against a real Git repository.
- Every route resolves paths through one module, so the ID/filename mismatch
  cannot recur.
- Resume data is validated at every boundary, including Gemini output.
- The README describes the code that ships.

## Non-goals

- Changing where the Git PAT lives. It stays base64-encoded in `localStorage`
  and embedded in the on-disk remote URL. The README will state that exposure
  plainly instead of implying it is secure.
- Multi-user support, authentication, or deployment beyond localhost.
- Redesigning the visual language. Polish means correctness and consistency
  within the existing design, not a new look.

## Architecture

### Storage addressing

Resumes live in a separate Git repository cloned to `WORKSPACE_PATH`:

```
workspace/resumes/
├── resumes/
│   ├── .metadata.json        # index: id, name, fileName, category, …
│   └── {slug}-{id8}.json     # one file per resume
└── pdfs/
    └── {slug}-{id8}.pdf
```

Filenames stay human-readable because the premise of the product is a Git
repository a person can browse on GitHub. UUID filenames were rejected for that
reason; per-file embedded metadata was rejected because it makes every listing
read every file and pollutes the content diffs the app exists to display.

The mismatch bugs came from routes constructing paths independently — some by
`${id}.json`, some by metadata lookup. The fix is structural.

### `src/lib/resumeStore.ts` (new)

Sole owner of workspace layout. No route builds a path itself.

| Function | Behavior |
|---|---|
| `list()` | All metadata entries, newest first |
| `resolve(id)` | `{ meta, absPath, relPath }`; throws `ResumeNotFoundError` |
| `read(id)` | Parsed, schema-validated `ResumeData` |
| `write(id, data)` | Validates, writes, bumps `lastModified` |
| `create({name, category})` | Allocates id + slug, writes empty resume, updates index |
| `remove(id)` | Deletes JSON, PDF, and index entry |
| `patchMeta(id, patch)` | Partial metadata update |

`.metadata.json` reads and writes are serialized through a single in-process
promise chain so concurrent autosaves cannot interleave and lose entries.

### `src/lib/gitWorkspace.ts` (new)

Wraps `simple-git` for the workspace repo: `commit(paths, msg)`,
`pushIfRemote()`, `logForFile(relPath)`, `diffFile(a, b, relPath)`,
`showText(rev, relPath)`, `showBinary(rev, relPath)`.

`showBinary` spawns `git show` directly and collects a `Buffer`. This is the
actual fix for corrupted PDF downloads — `simple-git` decodes output as UTF-8,
which destroys binary content. Every other method delegates to `simple-git`.

Push failures are non-fatal and surface as a `pushed: false` field, never as a
thrown error: a local commit that did not reach the remote is still a commit.

### `src/lib/resumeSchema.ts` (new)

`zod` schemas mirroring `src/types/resume.ts`. Applied to:

- `PUT /api/resumes/[id]` request bodies
- `POST /api/import` before anything touches disk
- **Gemini output**, which is currently `JSON.parse`d and trusted directly into
  storage

Validation failures return 400 with the field path, not a 500.

### Routes

New:

| Route | Methods |
|---|---|
| `/api/resumes` | `GET` (list), `POST` (create) |
| `/api/resumes/[id]` | `GET`, `PUT`, `DELETE` |
| `/api/resumes/[id]/commit` | `POST` |

The client is changed to use these REST verbs rather than the `/list` and
`/create` paths it currently guesses at.

Repaired:

- `/api/history/[id]/diff` accepts both `commit1`/`commit2` and `from`/`to`, so
  neither existing caller can be wrong.
- `/api/history/[id]/version` and `/api/export/json` resolve through
  `resumeStore` instead of `${id}.json`.
- `/api/history/[id]/pdf` uses `gitWorkspace.showBinary`.
- `/api/export/pdf` and `/api/import` route all path handling through the store.

Deleted: `/api/resume` (singular; wrote to a gitignored `data/resume.json` no
component referenced), `/api/sync` (committed the application's own repository
against a hardcoded `main`), `/api/extract-docx` (unreferenced),
`src/lib/mcpExtractor.ts` and `docxParser.extractDocxContent` (both only
`throw`), `src/lib/formatText.ts` (dead, and the reason the build fails).

### DOCX import

The health endpoint reports MCP as "degraded — using mammoth.js fallback".
No such fallback exists; `mammoth` is a dependency that is never imported.

`/api/mcp/extract-text` gains a real fallback: try the MCP bridge, and on any
failure extract with `mammoth` and report which path was used. DOCX import then
works without a running Python MCP server, and the health report becomes true.
`USE_MCP` is documented in `env.template`.

## Error handling

Server routes return `{ error, details? }` with a meaningful status: 400
validation, 404 unknown id, 409 Git conflict, 500 otherwise. Internal error
messages are logged, not returned verbatim.

The client replaces every `alert()` and `confirm()` with the existing `Toast`
and `ConfirmDialog` components, both already written. A `ToastContainer` stacks
toasts vertically — today each renders at `fixed bottom-4 right-4` and they
overlap.

## UI corrections

- **Unbounded arrays.** `ResumeForm` hardcodes exactly 3 highlights, 4 skill
  keywords, and 2 courses, with source comments describing it as demo
  scaffolding. All three become `useFieldArray` with add/remove.
- **Undo/redo.** `ResumeForm` takes `defaultValues` once, so undo updates the
  preview while the form keeps and then re-pushes the stale values. The form
  gains a controlled reset keyed to external state changes.
- **Keyboard handler.** The editor's `keydown` effect depends on
  `[resumeId, router]` and captures `handleCommit` / `handleExportPDF` from the
  first render. Handlers move to refs. Export PDF moves off `Ctrl+P`, which
  belongs to the browser's print dialog, to `Ctrl+Shift+P`.
- **Dark mode.** `globals.css` recolors only `<body>` under
  `prefers-color-scheme: dark` while every surface is hardcoded light, so dark
  mode currently looks worse than none. The block is removed; the app commits to
  light.
- **Global hover transform.** `button:hover { transform: translateY(-2px) }`
  applies to every button including icon-only controls inside modals. Scoped to
  an opt-in class.
- **Metadata.** `layout.tsx` still declares `title: "Create Next App"`.
- **Health page.** Calls Gemini on every page load, spending quota to render a
  status dot. Becomes an explicit "Test Gemini" action; the passive check
  reports only whether the key is configured.

## PDF generation

`generateResumeHTML` interpolates resume content into an HTML string with no
escaping, and prints literal `undefined` for absent phone/location values. Both
are fixed: an `escapeHtml` helper on every interpolation, and joined-with-
separator helpers that omit missing fields rather than rendering them.

## Testing

Vitest, so `npm test` means something. Coverage:

- `resumeStore` against a real temp directory: create/read/write/remove,
  metadata integrity, unknown-id behavior, concurrent write serialization
- `resumeSchema`: accepts known-good resumes, rejects each malformed shape
- `pdfGenerator`: HTML escaping, omission of absent optional fields
- `gitWorkspace`: against a temp repo — commit, log, diff, and that
  `showBinary` round-trips bytes unchanged
- Route contracts: diff accepts both parameter spellings; unknown id yields 404

## Verification

Definition of done, each confirmed by running the command:

1. `npx tsc --noEmit` — clean
2. `npm run build` — exits 0
3. `npm test` — all pass
4. `npm run lint` — clean (`next lint` was removed in Next 16; the script is
   replaced with a direct `eslint` invocation)
5. Manual: connect a repo, create a resume, edit it, confirm autosave, commit,
   export PDF, open history, view a diff, restore a version

## Risks

- **Puppeteer/Chromium** may not be present. PDF generation is verified
  manually; tests cover HTML generation only.
- **Gemini and MCP** are external. Import is verified manually; the mammoth
  fallback is unit-testable and will be tested.
- **Restore semantics.** `git checkout <commit> -- <file>` stages the old
  content without committing, leaving the workspace dirty. The restore route
  will commit the revert explicitly so history stays linear and the working
  tree stays clean.
