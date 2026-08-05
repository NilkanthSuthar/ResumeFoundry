import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import simpleGit from 'simple-git';

/**
 * Route handlers exercised directly against a real workspace repo.
 *
 * These lock in the two contracts that were broken in opposite directions: the
 * diff route rejecting the query parameters its own caller sent, and the
 * version route looking for a filename that is never written.
 */
let workspace: string;
let store: typeof import('@/lib/resumeStore');
let gw: typeof import('@/lib/gitWorkspace');
let diffRoute: typeof import('@/app/api/history/[id]/diff/route');
let versionRoute: typeof import('@/app/api/history/[id]/version/route');

const sample = {
  basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
  work: [],
  education: [],
  skills: [],
};

const params = (id: string) => ({ params: Promise.resolve({ id }) });

let resumeId: string;
let commits: { hash: string }[];

beforeEach(async () => {
  workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'resumefoundry-routes-'));
  process.env.WORKSPACE_PATH = workspace;

  store = await import('@/lib/resumeStore');
  gw = await import('@/lib/gitWorkspace');
  diffRoute = await import('@/app/api/history/[id]/diff/route');
  versionRoute = await import('@/app/api/history/[id]/version/route');

  const git = simpleGit(workspace);
  await git.init();
  await git.addConfig('user.email', 'test@example.com');
  await git.addConfig('user.name', 'Test');

  await store.ensureLayout();
  const meta = await store.create({ name: 'Route Test', data: sample });
  resumeId = meta.id;

  const { relPath } = await store.resolve(resumeId);
  await gw.commit([relPath], 'first');

  await store.write(resumeId, {
    ...sample,
    basics: { ...sample.basics, name: 'Grace Hopper' },
  });
  await gw.commit([relPath], 'second');

  commits = await gw.logForFile(relPath);
});

afterEach(async () => {
  await fs.rm(workspace, { recursive: true, force: true }).catch(() => undefined);
});

describe('GET /api/history/[id]/diff', () => {
  it('accepts commit1/commit2, as VersionHistory sends', async () => {
    const url = `http://localhost/api/history/${resumeId}/diff?commit1=${commits[1].hash}&commit2=${commits[0].hash}`;
    const response = await diffRoute.GET(new Request(url), params(resumeId));

    expect(response.status).toBe(200);
    expect((await response.json()).diff).toContain('Grace Hopper');
  });

  it('accepts from/to, as VisualDiffViewer sends', async () => {
    // This spelling used to 400 unconditionally, so the visual diff never
    // rendered a text diff.
    const url = `http://localhost/api/history/${resumeId}/diff?from=${commits[1].hash}&to=${commits[0].hash}`;
    const response = await diffRoute.GET(new Request(url), params(resumeId));

    expect(response.status).toBe(200);
    expect((await response.json()).diff).toContain('Grace Hopper');
  });

  it('400s when only one hash is supplied', async () => {
    const url = `http://localhost/api/history/${resumeId}/diff?commit1=${commits[0].hash}`;
    const response = await diffRoute.GET(new Request(url), params(resumeId));
    expect(response.status).toBe(400);
  });

  it('404s for an unknown resume rather than 500', async () => {
    const url = `http://localhost/api/history/nope/diff?from=${commits[1].hash}&to=${commits[0].hash}`;
    const response = await diffRoute.GET(new Request(url), params('nope'));
    expect(response.status).toBe(404);
  });
});

describe('GET /api/history/[id]/version', () => {
  it('resolves the id through metadata rather than <id>.json', async () => {
    const url = `http://localhost/api/history/${resumeId}/version?commit=${commits[1].hash}`;
    const response = await versionRoute.GET(new Request(url), params(resumeId));

    expect(response.status).toBe(200);
    expect((await response.json()).basics.name).toBe('Ada Lovelace');
  });

  it('returns the newer content for the newer commit', async () => {
    const url = `http://localhost/api/history/${resumeId}/version?commit=${commits[0].hash}`;
    const response = await versionRoute.GET(new Request(url), params(resumeId));
    expect((await response.json()).basics.name).toBe('Grace Hopper');
  });

  it('400s without a commit hash', async () => {
    const url = `http://localhost/api/history/${resumeId}/version`;
    const response = await versionRoute.GET(new Request(url), params(resumeId));
    expect(response.status).toBe(400);
  });

  it('404s for an unknown resume', async () => {
    const url = `http://localhost/api/history/nope/version?commit=${commits[0].hash}`;
    const response = await versionRoute.GET(new Request(url), params('nope'));
    expect(response.status).toBe(404);
  });
});
