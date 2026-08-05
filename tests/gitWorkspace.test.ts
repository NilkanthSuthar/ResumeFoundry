import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import simpleGit from 'simple-git';

/**
 * Exercises gitWorkspace against a real repository in a temp directory. The
 * behaviour under test — that binary content survives a round trip — cannot be
 * demonstrated against a mock, since the bug was in how the underlying library
 * decoded process output.
 */
let workspace: string;
let git: ReturnType<typeof simpleGit>;
let gw: typeof import('@/lib/gitWorkspace');

/** Bytes that are not valid UTF-8, as found in every real PDF. */
const BINARY = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x00, 0xff, 0xfe, 0x80, 0x81, 0x0a, 0x90, 0xab,
]);

beforeEach(async () => {
  workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'resumefoundry-git-'));
  process.env.WORKSPACE_PATH = workspace;
  gw = await import('@/lib/gitWorkspace');

  git = simpleGit(workspace);
  await git.init();
  await git.addConfig('user.email', 'test@example.com');
  await git.addConfig('user.name', 'Test');
  // Windows checkout normalization would rewrite bytes in a "text" file.
  await git.addConfig('core.autocrlf', 'false');

  await fs.mkdir(path.join(workspace, 'resumes'), { recursive: true });
  await fs.mkdir(path.join(workspace, 'pdfs'), { recursive: true });
});

afterEach(async () => {
  await fs.rm(workspace, { recursive: true, force: true }).catch(() => undefined);
});

async function writeResume(contents: object) {
  await fs.writeFile(
    path.join(workspace, 'resumes', 'a.json'),
    JSON.stringify(contents, null, 2),
    'utf-8'
  );
}

describe('isRepo', () => {
  it('is true for an initialized workspace', async () => {
    expect(await gw.isRepo()).toBe(true);
  });
});

describe('commit', () => {
  it('reports committed for a new file', async () => {
    await writeResume({ v: 1 });
    const result = await gw.commit(['resumes/a.json'], 'first');
    expect(result.committed).toBe(true);
  });

  it('reports pushed false when there is no origin', async () => {
    await writeResume({ v: 1 });
    const result = await gw.commit(['resumes/a.json'], 'first');
    expect(result.pushed).toBe(false);
    expect(result.pushError).toBeUndefined();
  });

  it('reports committed false when nothing changed', async () => {
    await writeResume({ v: 1 });
    await gw.commit(['resumes/a.json'], 'first');

    const second = await gw.commit(['resumes/a.json'], 'again');
    expect(second.committed).toBe(false);
  });

  it('leaves a clean tree behind', async () => {
    await writeResume({ v: 1 });
    await gw.commit(['resumes/a.json'], 'first');
    expect((await git.status()).isClean()).toBe(true);
  });
});

describe('logForFile', () => {
  it('returns one entry per commit touching the file, newest first', async () => {
    await writeResume({ v: 1 });
    await gw.commit(['resumes/a.json'], 'first');
    await writeResume({ v: 2 });
    await gw.commit(['resumes/a.json'], 'second');

    const log = await gw.logForFile('resumes/a.json');
    expect(log).toHaveLength(2);
    expect(log[0].message).toBe('second');
    expect(log[0].author).toBe('Test');
  });
});

describe('diffFile', () => {
  it('shows the changed lines between two commits', async () => {
    await writeResume({ name: 'before' });
    await gw.commit(['resumes/a.json'], 'first');
    await writeResume({ name: 'after' });
    await gw.commit(['resumes/a.json'], 'second');

    const [newer, older] = await gw.logForFile('resumes/a.json');
    const diff = await gw.diffFile(older.hash, newer.hash, 'resumes/a.json');

    expect(diff).toContain('-  "name": "before"');
    expect(diff).toContain('+  "name": "after"');
  });
});

describe('showText', () => {
  it('returns the file contents at a past commit', async () => {
    await writeResume({ name: 'v1' });
    await gw.commit(['resumes/a.json'], 'first');
    const [first] = await gw.logForFile('resumes/a.json');

    await writeResume({ name: 'v2' });
    await gw.commit(['resumes/a.json'], 'second');

    expect(JSON.parse(await gw.showText(first.hash, 'resumes/a.json')).name).toBe('v1');
  });
});

describe('showBinary', () => {
  it('round-trips non-UTF-8 bytes unchanged', async () => {
    await fs.writeFile(path.join(workspace, 'pdfs', 'a.pdf'), BINARY);
    await gw.commit(['pdfs/a.pdf'], 'add pdf');
    const [commit] = await gw.logForFile('pdfs/a.pdf');

    const restored = await gw.showBinary(commit.hash, 'pdfs/a.pdf');

    expect(restored.length).toBe(BINARY.length);
    expect(restored.equals(BINARY)).toBe(true);
  });

  it('differs from the text path, which is what corrupted PDFs', async () => {
    await fs.writeFile(path.join(workspace, 'pdfs', 'a.pdf'), BINARY);
    await gw.commit(['pdfs/a.pdf'], 'add pdf');
    const [commit] = await gw.logForFile('pdfs/a.pdf');

    const asText = Buffer.from(await gw.showText(commit.hash, 'pdfs/a.pdf'), 'utf-8');
    const asBinary = await gw.showBinary(commit.hash, 'pdfs/a.pdf');

    // The text path mangles the high bytes into replacement characters; the
    // binary path is byte-exact. If these ever match, the regression is back.
    expect(asBinary.equals(BINARY)).toBe(true);
    expect(asText.equals(BINARY)).toBe(false);
  });

  it('rejects for a path that does not exist at that revision', async () => {
    await writeResume({ v: 1 });
    await gw.commit(['resumes/a.json'], 'first');
    const [commit] = await gw.logForFile('resumes/a.json');

    await expect(gw.showBinary(commit.hash, 'pdfs/missing.pdf')).rejects.toThrow();
  });
});

describe('restore', () => {
  it('brings back old content and commits the revert', async () => {
    await writeResume({ name: 'original' });
    await gw.commit(['resumes/a.json'], 'first');
    const [first] = await gw.logForFile('resumes/a.json');

    await writeResume({ name: 'changed' });
    await gw.commit(['resumes/a.json'], 'second');

    const result = await gw.restore(first.hash, ['resumes/a.json'], 'restore');

    expect(result.committed).toBe(true);
    const onDisk = JSON.parse(
      await fs.readFile(path.join(workspace, 'resumes', 'a.json'), 'utf-8')
    );
    expect(onDisk.name).toBe('original');
  });

  it('leaves the working tree clean rather than staged', async () => {
    // git checkout <rev> -- <path> stages without committing. A dirty tree
    // meant the next unrelated save swept the revert into its own commit.
    await writeResume({ name: 'original' });
    await gw.commit(['resumes/a.json'], 'first');
    const [first] = await gw.logForFile('resumes/a.json');

    await writeResume({ name: 'changed' });
    await gw.commit(['resumes/a.json'], 'second');
    await gw.restore(first.hash, ['resumes/a.json'], 'restore');

    expect((await git.status()).isClean()).toBe(true);
  });

  it('tolerates a path absent from the target commit', async () => {
    await writeResume({ name: 'original' });
    await gw.commit(['resumes/a.json'], 'first');
    const [first] = await gw.logForFile('resumes/a.json');

    await writeResume({ name: 'changed' });
    await gw.commit(['resumes/a.json'], 'second');

    // pdfs/a.pdf never existed — a resume predating its first PDF export.
    const result = await gw.restore(
      first.hash,
      ['resumes/a.json', 'pdfs/a.pdf'],
      'restore'
    );
    expect(result.committed).toBe(true);
  });
});
