import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { ResumeData } from '@/types/resume';
import {
  MetadataFileSchema,
  ResumeDataSchema,
  ResumeMeta,
  describeIssues,
} from './resumeSchema';

/**
 * Sole owner of the workspace layout.
 *
 * Routes used to build paths themselves, and disagreed about how: some read
 * `resumes/${id}.json`, others resolved the filename through .metadata.json.
 * Files are written under the second scheme, so the first always 404'd. Keeping
 * every path in one module makes that class of mismatch impossible rather than
 * merely fixed.
 *
 * Layout:
 *   <workspace>/resumes/.metadata.json     index of every resume
 *   <workspace>/resumes/<slug>-<id8>.json  one file per resume
 *   <workspace>/pdfs/<slug>-<id8>.pdf      generated PDFs
 *
 * Filenames stay human-readable because the product's premise is a Git
 * repository a person can browse on GitHub.
 */

export class ResumeNotFoundError extends Error {
  constructor(id: string) {
    super(`No resume with id ${id}`);
    this.name = 'ResumeNotFoundError';
  }
}

export class ResumeValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Invalid resume data: ${issues.join('; ')}`);
    this.name = 'ResumeValidationError';
    this.issues = issues;
  }
}

export interface ResolvedResume {
  meta: ResumeMeta;
  /** Absolute path to the JSON file. */
  absPath: string;
  /** Path relative to the workspace root, as Git wants it. */
  relPath: string;
  /** Absolute path to the PDF, whether or not it exists yet. */
  pdfAbsPath: string;
  /** PDF path relative to the workspace root. */
  pdfRelPath: string;
}

export function workspaceRoot(): string {
  return path.resolve(process.env.WORKSPACE_PATH || './workspace/resumes');
}

function resumesDir(): string {
  return path.join(workspaceRoot(), 'resumes');
}

function pdfsDir(): string {
  return path.join(workspaceRoot(), 'pdfs');
}

function metadataPath(): string {
  return path.join(resumesDir(), '.metadata.json');
}

/**
 * Autosave fires every three seconds while typing, and PDF export writes
 * metadata too. Without serialization, two overlapping read-modify-write cycles
 * on .metadata.json lose whichever entry was written first. Every mutation
 * queues onto this chain.
 */
let metadataQueue: Promise<unknown> = Promise.resolve();

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = metadataQueue.then(operation, operation);
  // Keep the chain alive even if this operation rejects.
  metadataQueue = result.catch(() => undefined);
  return result;
}

async function readMetadata(): Promise<{ resumes: ResumeMeta[] }> {
  try {
    const raw = await fs.readFile(metadataPath(), 'utf-8');
    const parsed = MetadataFileSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      // A hand-edited or partially written index should not take the app down.
      console.error('Malformed .metadata.json:', describeIssues(parsed.error));
      return { resumes: [] };
    }
    return parsed.data;
  } catch {
    return { resumes: [] };
  }
}

async function writeMetadata(metadata: { resumes: ResumeMeta[] }): Promise<void> {
  await fs.mkdir(resumesDir(), { recursive: true });
  await fs.writeFile(metadataPath(), JSON.stringify(metadata, null, 2), 'utf-8');
}

/** `Senior ML Engineer` -> `senior-ml-engineer`. Never empty. */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'resume';
}

function fileNameFor(name: string, id: string): string {
  return `${slugify(name)}-${id.slice(0, 8)}.json`;
}

function toResolved(meta: ResumeMeta): ResolvedResume {
  const pdfFileName = meta.fileName.replace(/\.json$/, '.pdf');
  return {
    meta,
    absPath: path.join(resumesDir(), meta.fileName),
    relPath: `resumes/${meta.fileName}`,
    pdfAbsPath: path.join(pdfsDir(), pdfFileName),
    pdfRelPath: `pdfs/${pdfFileName}`,
  };
}

/** Metadata for every resume whose file is actually on disk, newest first. */
export async function list(): Promise<ResumeMeta[]> {
  const { resumes } = await readMetadata();

  let pdfFiles: string[] = [];
  try {
    pdfFiles = await fs.readdir(pdfsDir());
  } catch {
    // No PDFs generated yet.
  }

  const entries = await Promise.all(
    resumes.map(async (meta) => {
      try {
        const stats = await fs.stat(path.join(resumesDir(), meta.fileName));
        return {
          ...meta,
          lastModified: stats.mtime,
          hasPDF: pdfFiles.includes(meta.fileName.replace(/\.json$/, '.pdf')),
        };
      } catch {
        // Indexed but the file is gone — drop it rather than surfacing a card
        // that 404s when clicked.
        return null;
      }
    })
  );

  return entries
    .filter((entry): entry is ResumeMeta => entry !== null)
    .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime());
}

export async function resolve(id: string): Promise<ResolvedResume> {
  const { resumes } = await readMetadata();
  const meta = resumes.find((entry) => entry.id === id);
  if (!meta) throw new ResumeNotFoundError(id);
  return toResolved(meta);
}

export async function read(id: string): Promise<ResumeData> {
  const { absPath } = await resolve(id);
  const raw = await fs.readFile(absPath, 'utf-8');
  return parseResume(JSON.parse(raw));
}

/** Validates, then normalizes: defaults filled in, unknown keys dropped. */
export function parseResume(candidate: unknown): ResumeData {
  const parsed = ResumeDataSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new ResumeValidationError(describeIssues(parsed.error));
  }
  return parsed.data as ResumeData;
}

export async function write(id: string, data: unknown): Promise<ResolvedResume> {
  const validated = parseResume(data);
  const resolved = await resolve(id);
  await fs.mkdir(resumesDir(), { recursive: true });
  await fs.writeFile(resolved.absPath, JSON.stringify(validated, null, 2), 'utf-8');
  return patchMeta(id, { lastModified: new Date() });
}

const EMPTY_RESUME: ResumeData = {
  basics: {
    name: '',
    email: '',
    phone: '',
    url: '',
    summary: '',
    location: '',
    profiles: [],
  },
  work: [],
  education: [],
  skills: [],
  projects: [],
};

export async function create(input: {
  name: string;
  category?: string;
  data?: unknown;
}): Promise<ResumeMeta> {
  const data = input.data === undefined ? EMPTY_RESUME : parseResume(input.data);

  return serialize(async () => {
    const metadata = await readMetadata();
    const id = randomUUID();
    const meta: ResumeMeta = {
      id,
      name: input.name,
      fileName: fileNameFor(input.name, id),
      category: input.category || 'General',
      lastModified: new Date(),
      commits: 0,
      hasPDF: false,
    };

    await fs.mkdir(resumesDir(), { recursive: true });
    await fs.writeFile(
      path.join(resumesDir(), meta.fileName),
      JSON.stringify(data, null, 2),
      'utf-8'
    );

    metadata.resumes.push(meta);
    await writeMetadata(metadata);
    return meta;
  });
}

export async function duplicate(
  sourceId: string,
  input: { name: string; category?: string }
): Promise<ResumeMeta> {
  const source = await resolve(sourceId);
  const data = JSON.parse(await fs.readFile(source.absPath, 'utf-8'));
  return create({
    name: input.name,
    category: input.category || source.meta.category,
    data,
  });
}

export async function remove(id: string): Promise<ResumeMeta> {
  return serialize(async () => {
    const metadata = await readMetadata();
    const index = metadata.resumes.findIndex((entry) => entry.id === id);
    if (index === -1) throw new ResumeNotFoundError(id);

    const [meta] = metadata.resumes.splice(index, 1);
    const resolved = toResolved(meta);

    await fs.unlink(resolved.absPath).catch(() => undefined);
    await fs.unlink(resolved.pdfAbsPath).catch(() => undefined);
    await writeMetadata(metadata);
    return meta;
  });
}

export async function patchMeta(
  id: string,
  patch: Partial<Omit<ResumeMeta, 'id'>>
): Promise<ResolvedResume> {
  return serialize(async () => {
    const metadata = await readMetadata();
    const meta = metadata.resumes.find((entry) => entry.id === id);
    if (!meta) throw new ResumeNotFoundError(id);

    Object.assign(meta, patch);
    await writeMetadata(metadata);
    return toResolved(meta);
  });
}

/** Creates the workspace directory skeleton and an empty index. */
export async function ensureLayout(): Promise<void> {
  await fs.mkdir(resumesDir(), { recursive: true });
  await fs.mkdir(pdfsDir(), { recursive: true });
  try {
    await fs.access(metadataPath());
  } catch {
    await writeMetadata({ resumes: [] });
  }
}
