# ResumeFoundry

Version-controlled resume management. Resumes are stored as JSON in a Git
repository you own, edited through a split-screen editor with live preview, and
exported to PDF — with every save committed, so you can diff two versions of
your resume the way you would diff code.

## ⚠️ License & Usage

Copyright (c) 2025 Nilkanth Suthar. All Rights Reserved.

- ✅ **Personal use allowed** (non-commercial only)
- ❌ **NO commercial use**
- ❌ **NO modifications or derivative works**
- ❌ **NO redistribution**

See [LICENSE](LICENSE) for full terms. For inquiries, contact: nilkanthsuthar@protonmail.com

## What it does

**Git-backed versioning.** Resumes live in a separate private repository. Saving
commits the JSON; exporting a PDF commits both the JSON and the rendered PDF.
History, diffs, and restore all read from real Git commits — restoring commits
the revert, so history stays linear and the working tree stays clean.

**DOCX import.** Extract the text from a Word resume, review it, then let Gemini
turn it into structured JSON. Extraction works out of the box through
[mammoth](https://github.com/mwilliamson/mammoth.js); the Python MCP Word
Document Server is optional and falls back to mammoth if it is not running.

**Split-screen editor.** Form on the left, page-accurate preview on the right,
in CMU Serif at Letter dimensions. Autosaves three seconds after you stop
typing. Warns when content overflows one page.

**Version comparison.** Side-by-side rendered previews of any two commits, or a
plain text diff of the underlying JSON.

**Multiple resumes.** Categorised, searchable, duplicable — one tailored variant
per kind of role.

## Requirements

- **Node.js 20.11+** and npm
- **Git** on your PATH
- A **private GitHub repository** to store resumes in (separate from this repo)
- A **GitHub personal access token** with `repo` scope
- A **Google Gemini API key** ([get one](https://aistudio.google.com/apikey)) —
  needed only for DOCX import
- **Python 3.12+** — optional, only for the MCP extraction path

## Setup

```bash
git clone https://github.com/NilkanthSuthar/ResumeFoundry.git
cd ResumeFoundry
npm install
cp env.template .env.local
```

Edit `.env.local` — at minimum set `GEMINI_API_KEY` if you plan to import DOCX
files. Every variable is documented in [env.template](env.template).

```bash
npm run dev
```

Open http://localhost:3000 and connect your resume repository. If the repository
is empty, the app initialises its structure and pushes the first commit.

System status is at http://localhost:3000/health.

To run the MCP bridge alongside the app, set `USE_MCP=true` and
`MCP_SERVER_PATH` in `.env.local`, then use `npm run dev:mcp` instead.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server on port 3000 |
| `npm run dev:mcp` | Dev server plus the MCP bridge on port 3001 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Run the test suite (Vitest) |
| `npm run test:watch` | Tests in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run mcp-bridge` | MCP bridge alone |

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Y` | Redo |
| `Ctrl/Cmd + S` | Save & commit |
| `Ctrl/Cmd + Shift + P` | Export PDF |
| `Ctrl/Cmd + H` | Version history |
| `Ctrl/Cmd + B` | Toggle preview |
| `Esc` | Close dialogs |

`Ctrl+P` is deliberately left to the browser's print dialog.

## Architecture

Next.js 16 (App Router, Turbopack) with TypeScript and Tailwind CSS 4.
`simple-git` drives Git, Puppeteer renders PDFs, and zod validates resume data
at every boundary — including Gemini's output, which is model-generated and
therefore untrusted.

Two modules own the parts that used to be spread across routes:

- **`src/lib/resumeStore.ts`** — the only place that knows the workspace layout.
  Every route resolves an id to a path through it, so a route cannot invent its
  own filename convention. Metadata writes are serialized, because autosave and
  PDF export can otherwise interleave and drop an index entry.
- **`src/lib/gitWorkspace.ts`** — all Git access, always scoped to the workspace
  repository. Its `showBinary` spawns `git show` and collects raw buffers;
  `simple-git` decodes output as UTF-8, which corrupts PDFs.

```
src/
├── app/
│   ├── api/
│   │   ├── resumes/
│   │   │   ├── list/route.ts          GET    list resumes
│   │   │   ├── create/route.ts        POST   create
│   │   │   ├── duplicate/route.ts     POST   duplicate
│   │   │   └── [id]/
│   │   │       ├── route.ts           GET/PUT/DELETE
│   │   │       └── commit/route.ts    POST   commit to Git
│   │   ├── history/[id]/
│   │   │   ├── route.ts               GET    commit log
│   │   │   ├── diff/route.ts          GET    diff between commits
│   │   │   ├── version/route.ts       GET    content at a commit
│   │   │   ├── restore/route.ts       POST   restore a version
│   │   │   └── pdf/route.ts           GET    PDF from a commit
│   │   ├── export/{pdf,json}/route.ts POST   export
│   │   ├── import/route.ts            POST   parse extracted text
│   │   ├── mcp/extract-text/route.ts  POST   DOCX → text
│   │   ├── git/{connect,status}/      Git connection
│   │   └── health/route.ts            GET    system status
│   ├── editor/[resumeId]/page.tsx     Editor
│   ├── health/page.tsx                Status dashboard
│   └── page.tsx                       Home
├── components/                        UI
├── hooks/                             useToast, useUndoRedo
├── lib/
│   ├── resumeStore.ts                 Workspace layout and CRUD
│   ├── gitWorkspace.ts                Git operations
│   ├── resumeSchema.ts                zod schemas
│   ├── docxExtract.ts                 MCP with mammoth fallback
│   ├── geminiClient.ts                Resume parsing
│   ├── pdfGenerator.ts                Puppeteer rendering
│   └── apiError.ts                    Error → response mapping
└── types/resume.ts                    Interfaces
tests/                                 Vitest suites
```

## Your resume repository

Created automatically on first connect:

```
your-resume-repo/
├── resumes/
│   ├── .metadata.json          index: id, name, filename, category
│   └── <slug>-<id8>.json       one file per resume
└── pdfs/
    └── <slug>-<id8>.pdf
```

Filenames are human-readable so the repository is worth browsing on GitHub.
Resolution from id to filename always goes through `.metadata.json`.

## Resume schema

```typescript
{
  basics: {
    name: string;
    email: string;
    phone?: string;
    url?: string;
    summary?: string;
    location?: string;
    profiles?: Array<{ network: string; username: string; url: string }>;
  };
  work: Array<{
    id: string;
    company: string;
    position: string;
    website?: string;
    startDate: string;
    endDate?: string;
    location?: string;
    summary: string;
    highlights: string[];
  }>;
  education: Array<{
    id: string;
    institution: string;
    area: string;
    studyType: string;
    startDate: string;
    endDate?: string;
    score?: string;
    courses?: string[];
  }>;
  skills: Array<{ name: string; level?: string; keywords: string[] }>;
  projects?: Array<{
    name: string;
    description: string;
    url?: string;
    keywords?: string[];
  }>;
}
```

Enforced at runtime by `src/lib/resumeSchema.ts`. Invalid data is rejected with
a 400 naming the offending field rather than written to disk.

## Security

Read this before pointing the app at a repository.

**Your access token is not stored securely.** It is base64-encoded into
`localStorage`, which is obfuscation, not encryption — any script running on the
page can read it. It is also embedded in the workspace repository's remote URL,
so it sits in plaintext in `workspace/resumes/.git/config`.

API responses and logs redact it: `/api/git/status` strips credentials from the
remote URL before returning it, and git error text is scrubbed before being
logged or sent to the client. That closes the accidental disclosure paths — it
does not change where the token is stored.

Given that, treat this as a single-user tool on a machine you control:

- Use a **fine-grained token scoped to the one resume repository**, not a
  classic token with blanket `repo` access
- Set an expiry and rotate it
- Do not run this on a shared or public machine
- Do not expose the dev server beyond localhost

Also:

- `.env.local` and `workspace/` are gitignored — keep them that way
- Store resumes in a **private** repository; they contain personal contact
  details
- Resume content is escaped before being rendered into PDF HTML

## Troubleshooting

**"Failed to clone repository"** — check the token has access to that specific
repository, the URL is right, and the branch exists. An empty repository is
fine; the app initialises it.

**Commits succeed but pushes fail** — the app reports this rather than failing
the save. Your work is committed locally. Check the token's expiry and its write
permission.

**PDF generation fails** — Puppeteer downloads Chromium on install. Re-run
`npm install`. On Linux you may need additional system libraries.

**The PDF renders in the wrong font** — the CMU Serif faces load from a CDN. If
it is unreachable, rendering falls back to Times New Roman after 15 seconds
rather than hanging.

**DOCX import fails** — import needs `GEMINI_API_KEY`. Extraction itself does
not; if it fails, the file is likely not a valid `.docx`. With `USE_MCP=true`,
a stopped bridge is not fatal — extraction falls back to mammoth and the
response says which path was used.

**"Invalid resume data"** — Gemini returned JSON that does not fit the schema.
The response lists the offending fields. Re-running the import usually resolves
it.

## Testing

```bash
npm test
```

Covers the resume store against real temporary directories, the schema's
accept/reject behaviour, PDF HTML escaping and field omission, Git operations
against real repositories — including that `showBinary` round-trips bytes
unchanged — and the history route contracts.

Puppeteer, Gemini, and the MCP bridge are exercised manually; the tests cover
the logic around them rather than the services themselves.

## Known limitations

- Single user, localhost only. No authentication.
- Light theme only.
- Concurrent edits to one resume in two tabs will overwrite each other; the
  last autosave wins.
- Restoring reloads the editor rather than merging into the open document.

---

**Built by Nilkanth Suthar** | [nilkanthsuthar@protonmail.com](mailto:nilkanthsuthar@protonmail.com)
