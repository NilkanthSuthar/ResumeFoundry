import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

/**
 * resumeStore reads WORKSPACE_PATH at call time, so each test points it at a
 * fresh temp directory. The module is imported once; no mocking of fs is
 * involved — these exercise real files, because the bugs being guarded against
 * were about what actually lands on disk.
 */
let workspace: string;
let store: typeof import('@/lib/resumeStore');

const sample = {
  basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
  work: [],
  education: [],
  skills: [],
};

beforeEach(async () => {
  workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'resumefoundry-store-'));
  process.env.WORKSPACE_PATH = workspace;
  store = await import('@/lib/resumeStore');
  await store.ensureLayout();
});

afterEach(async () => {
  await fs.rm(workspace, { recursive: true, force: true });
});

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(store.slugify('Senior ML Engineer')).toBe('senior-ml-engineer');
  });

  it('strips punctuation and collapses separators', () => {
    expect(store.slugify('Back-End  //  Dev!')).toBe('back-end-dev');
  });

  it('never returns an empty slug', () => {
    expect(store.slugify('!!!')).toBe('resume');
    expect(store.slugify('')).toBe('resume');
  });
});

describe('create', () => {
  it('writes a file whose name carries the slug and id prefix', async () => {
    const meta = await store.create({ name: 'ML Engineer', category: 'ML/AI' });
    expect(meta.fileName).toBe(`ml-engineer-${meta.id.slice(0, 8)}.json`);

    const onDisk = await fs.readdir(path.join(workspace, 'resumes'));
    expect(onDisk).toContain(meta.fileName);
  });

  it('defaults the category to General', async () => {
    const meta = await store.create({ name: 'Untitled' });
    expect(meta.category).toBe('General');
  });

  it('records the resume in the metadata index', async () => {
    const meta = await store.create({ name: 'Indexed' });
    const raw = await fs.readFile(
      path.join(workspace, 'resumes', '.metadata.json'),
      'utf-8'
    );
    expect(JSON.parse(raw).resumes.map((r: { id: string }) => r.id)).toContain(meta.id);
  });

  it('gives two resumes with the same name distinct files', async () => {
    const first = await store.create({ name: 'Same Name' });
    const second = await store.create({ name: 'Same Name' });
    expect(first.fileName).not.toBe(second.fileName);
    expect((await store.list()).length).toBe(2);
  });
});

describe('resolve', () => {
  it('maps an id to the slug-based path, not <id>.json', async () => {
    const meta = await store.create({ name: 'Resolve Me' });
    const resolved = await store.resolve(meta.id);

    expect(resolved.relPath).toBe(`resumes/${meta.fileName}`);
    expect(resolved.pdfRelPath).toBe(`pdfs/${meta.fileName.replace('.json', '.pdf')}`);
    // The bug this guards: nothing is ever stored at resumes/<id>.json.
    expect(resolved.relPath).not.toBe(`resumes/${meta.id}.json`);
  });

  it('throws ResumeNotFoundError for an unknown id', async () => {
    await expect(store.resolve('does-not-exist')).rejects.toBeInstanceOf(
      store.ResumeNotFoundError
    );
  });
});

describe('read and write', () => {
  it('round-trips resume content', async () => {
    const meta = await store.create({ name: 'Round Trip', data: sample });
    const loaded = await store.read(meta.id);
    expect(loaded.basics.name).toBe('Ada Lovelace');
  });

  it('persists an update', async () => {
    const meta = await store.create({ name: 'Editable', data: sample });
    await store.write(meta.id, {
      ...sample,
      basics: { ...sample.basics, name: 'Grace Hopper' },
    });
    expect((await store.read(meta.id)).basics.name).toBe('Grace Hopper');
  });

  it('rejects invalid data without touching the file', async () => {
    const meta = await store.create({ name: 'Protected', data: sample });

    await expect(store.write(meta.id, { basics: { name: 'No Email' } })).rejects.toBeInstanceOf(
      store.ResumeValidationError
    );

    // The good content must survive the rejected write.
    expect((await store.read(meta.id)).basics.email).toBe('ada@example.com');
  });

  it('throws for an unknown id rather than creating a file', async () => {
    await expect(store.write('nope', sample)).rejects.toBeInstanceOf(
      store.ResumeNotFoundError
    );
    expect(await fs.readdir(path.join(workspace, 'resumes'))).toEqual(['.metadata.json']);
  });
});

describe('list', () => {
  it('returns an empty array for a fresh workspace', async () => {
    expect(await store.list()).toEqual([]);
  });

  it('omits entries whose file has been deleted behind its back', async () => {
    const kept = await store.create({ name: 'Kept' });
    const orphaned = await store.create({ name: 'Orphaned' });

    await fs.unlink(path.join(workspace, 'resumes', orphaned.fileName));

    const ids = (await store.list()).map((r) => r.id);
    expect(ids).toContain(kept.id);
    expect(ids).not.toContain(orphaned.id);
  });

  it('survives a corrupt metadata file instead of throwing', async () => {
    await fs.writeFile(
      path.join(workspace, 'resumes', '.metadata.json'),
      '{ this is not json',
      'utf-8'
    );
    expect(await store.list()).toEqual([]);
  });
});

describe('remove', () => {
  it('deletes the file and the index entry', async () => {
    const meta = await store.create({ name: 'Doomed' });
    await store.remove(meta.id);

    expect(await store.list()).toEqual([]);
    await expect(store.resolve(meta.id)).rejects.toBeInstanceOf(store.ResumeNotFoundError);
  });

  it('throws for an unknown id', async () => {
    await expect(store.remove('missing')).rejects.toBeInstanceOf(store.ResumeNotFoundError);
  });
});

describe('duplicate', () => {
  it('copies content under a new id and file', async () => {
    const source = await store.create({ name: 'Original', data: sample });
    const copy = await store.duplicate(source.id, { name: 'Copy' });

    expect(copy.id).not.toBe(source.id);
    expect(copy.fileName).not.toBe(source.fileName);
    expect((await store.read(copy.id)).basics.name).toBe('Ada Lovelace');
  });

  it('inherits the source category when none is given', async () => {
    const source = await store.create({ name: 'Original', category: 'DevOps' });
    const copy = await store.duplicate(source.id, { name: 'Copy' });
    expect(copy.category).toBe('DevOps');
  });
});

describe('concurrent metadata writes', () => {
  it('keeps every entry when creates overlap', async () => {
    // Autosave, PDF export, and create all rewrite .metadata.json. Without
    // serialization, overlapping read-modify-write cycles drop entries.
    const names = Array.from({ length: 12 }, (_, i) => `Resume ${i}`);
    const created = await Promise.all(names.map((name) => store.create({ name })));

    const listed = await store.list();
    expect(listed).toHaveLength(12);
    expect(new Set(listed.map((r) => r.id))).toEqual(new Set(created.map((r) => r.id)));
  });

  it('keeps the index intact when writes and metadata patches overlap', async () => {
    const metas = await Promise.all(
      Array.from({ length: 6 }, (_, i) => store.create({ name: `R${i}`, data: sample }))
    );

    await Promise.all(metas.map((meta) => store.write(meta.id, sample)));

    expect(await store.list()).toHaveLength(6);
  });
});
