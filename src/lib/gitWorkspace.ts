import { spawn } from 'child_process';
import { access as fsAccess } from 'fs/promises';
import path from 'path';
import simpleGit, { SimpleGit } from 'simple-git';
import { workspaceRoot } from './resumeStore';

/**
 * Git operations against the workspace repository — the separate repo holding
 * the user's resumes, not this application's repo.
 *
 * Everything here is scoped to `workspaceRoot()`. An earlier /api/sync route
 * ran simple-git against `process.cwd()` and committed the application source
 * instead of the resume data; keeping the cwd in one place prevents a repeat.
 */

export interface CommitResult {
  /** False when the working tree held nothing to commit. */
  committed: boolean;
  /** False when there is no remote, or the push failed. */
  pushed: boolean;
  /** Present when a push was attempted and failed. */
  pushError?: string;
}

export function git(): SimpleGit {
  return simpleGit(workspaceRoot());
}

/**
 * Strips userinfo from a remote URL.
 *
 * Connecting embeds the access token in the remote as
 * `https://<token>@github.com/...`, so the URL is a live credential. Any place
 * that URL is returned, logged, or displayed leaks it — /api/git/status handed
 * the raw value to every caller. Never emit a remote URL without this.
 */
export function redactCredentials(remoteUrl: string | undefined | null): string {
  if (!remoteUrl) return 'Unknown';
  try {
    const url = new URL(remoteUrl);
    if (url.username || url.password) {
      url.username = '';
      url.password = '';
      return url.toString();
    }
    return remoteUrl;
  } catch {
    // Not a parseable URL — an SSH remote, say. Drop anything before '@' to be
    // safe rather than returning something that might carry a secret.
    return remoteUrl.replace(/\/\/[^@/]*@/, '//');
  }
}

/**
 * Removes embedded credentials from anywhere in a block of text.
 *
 * Git error output quotes the remote URL back verbatim, so a failed push
 * produces a message containing the token. These messages are logged and
 * returned to the client, so they get scrubbed first.
 */
export function redactSecrets(text: string): string {
  return text.replace(/([a-z][a-z0-9+.-]*:\/\/)[^@\s/]+@/gi, '$1');
}

export async function isRepo(): Promise<boolean> {
  try {
    return await git().checkIsRepo();
  } catch {
    return false;
  }
}

/**
 * Stages the given workspace-relative paths and commits them.
 *
 * A push failure is reported, never thrown: a commit that did not reach the
 * remote is still a commit, and the caller should tell the user that rather
 * than treating the whole save as failed.
 */
/**
 * Keeps the paths git can actually stage: those present on disk, plus those it
 * already tracks (so a deletion still stages). `git add` fails the whole call
 * with "pathspec did not match any files" on a single unknown path, which took
 * down restore whenever a resume had no PDF committed yet.
 */
async function stageablePaths(relPaths: string[]): Promise<string[]> {
  const repo = git();
  const root = workspaceRoot();

  const checks = await Promise.all(
    relPaths.map(async (relPath) => {
      try {
        await fsAccess(path.join(root, relPath));
        return relPath;
      } catch {
        const tracked = await repo.raw(['ls-files', '--', relPath]).catch(() => '');
        return tracked.trim() ? relPath : null;
      }
    })
  );

  return checks.filter((relPath): relPath is string => relPath !== null);
}

export async function commit(
  relPaths: string[],
  message: string
): Promise<CommitResult> {
  const repo = git();
  const paths = await stageablePaths(relPaths);

  if (paths.length === 0) {
    return { committed: false, pushed: false };
  }

  await repo.add(paths);

  const status = await repo.status();
  const staged = status.staged.length + status.created.length;
  if (staged === 0) {
    return { committed: false, pushed: false };
  }

  await repo.commit(message);

  const remotes = await repo.getRemotes();
  if (!remotes.some((remote) => remote.name === 'origin')) {
    return { committed: true, pushed: false };
  }

  try {
    const branch = await repo.branchLocal();
    await repo.push('origin', branch.current);
    return { committed: true, pushed: true };
  } catch (error) {
    // Git echoes the remote URL — token and all — in its error output, and
    // this message is both logged and returned to the client.
    const pushError = redactSecrets(
      error instanceof Error ? error.message : String(error)
    );
    console.error('Push to origin failed:', pushError);
    return { committed: true, pushed: false, pushError };
  }
}

export interface CommitInfo {
  hash: string;
  message: string;
  date: string;
  author: string;
  email: string;
}

export async function logForFile(
  relPath: string,
  maxCount = 50
): Promise<CommitInfo[]> {
  const log = await git().log({ file: relPath, maxCount });
  return log.all.map((entry) => ({
    hash: entry.hash,
    message: entry.message,
    date: entry.date,
    author: entry.author_name,
    email: entry.author_email,
  }));
}

export async function diffFile(
  fromRev: string,
  toRev: string,
  relPath: string
): Promise<string> {
  return git().diff([fromRev, toRev, '--', relPath]);
}

/** File contents at a revision, as text. */
export async function showText(rev: string, relPath: string): Promise<string> {
  return git().show([`${rev}:${relPath}`]);
}

/**
 * File contents at a revision, as raw bytes.
 *
 * simple-git decodes process output as UTF-8, which silently mangles every
 * non-text byte. Serving a PDF through it produced a file the size of the
 * original that no reader would open. Spawning git directly and concatenating
 * the stdout buffers is the only way to get the bytes back intact.
 */
export function showBinary(rev: string, relPath: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', ['show', `${rev}:${relPath}`], {
      cwd: workspaceRoot(),
    });

    const stdout: Buffer[] = [];
    let stderr = '';

    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve(Buffer.concat(stdout));
      } else {
        reject(new Error(stderr.trim() || `git show exited with code ${code}`));
      }
    });
  });
}

/**
 * Restores paths from a past commit and commits the revert.
 *
 * `git checkout <rev> -- <path>` stages the old content without committing it,
 * so the workspace is left dirty and the next unrelated save sweeps the revert
 * into its own commit. Committing here keeps history linear and readable.
 */
export async function restore(
  rev: string,
  relPaths: string[],
  message: string
): Promise<CommitResult> {
  const repo = git();

  for (const relPath of relPaths) {
    try {
      await repo.checkout([rev, '--', relPath]);
    } catch {
      // The path may not exist in that commit — a resume predating its first
      // PDF export, for instance. Restoring the rest is still correct.
    }
  }

  return commit(relPaths, message);
}
