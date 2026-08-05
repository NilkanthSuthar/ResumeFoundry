import { beforeEach, describe, expect, it } from 'vitest';

/**
 * Connecting embeds the access token in the workspace remote URL, so that URL
 * is a live credential. /api/git/status returned it verbatim to every caller,
 * and push failures carried it into logs and error responses because git
 * quotes the remote back in its own output.
 */
let gw: typeof import('@/lib/gitWorkspace');

const TOKEN = 'ghp_exampletoken1234567890';
const AUTHED = `https://${TOKEN}@github.com/owner/repo.git`;

beforeEach(async () => {
  process.env.WORKSPACE_PATH = './workspace/resumes';
  gw = await import('@/lib/gitWorkspace');
});

describe('redactCredentials', () => {
  it('removes an embedded token from an https remote', () => {
    const result = gw.redactCredentials(AUTHED);
    expect(result).not.toContain(TOKEN);
    expect(result).toContain('github.com/owner/repo.git');
  });

  it('removes user:password pairs', () => {
    const result = gw.redactCredentials('https://user:secret@example.com/r.git');
    expect(result).not.toContain('secret');
    expect(result).not.toContain('user');
  });

  it('leaves a clean URL recognisable', () => {
    const clean = 'https://github.com/owner/repo.git';
    expect(gw.redactCredentials(clean)).toBe(clean);
  });

  it('handles an SSH remote without throwing', () => {
    const ssh = 'git@github.com:owner/repo.git';
    expect(gw.redactCredentials(ssh)).toBe(ssh);
  });

  it('reports Unknown rather than empty for a missing remote', () => {
    expect(gw.redactCredentials(undefined)).toBe('Unknown');
    expect(gw.redactCredentials(null)).toBe('Unknown');
    expect(gw.redactCredentials('')).toBe('Unknown');
  });
});

describe('redactSecrets', () => {
  it('strips a token from a git error message', () => {
    const message = `fatal: unable to access '${AUTHED}': The requested URL returned error: 403`;
    const result = gw.redactSecrets(message);

    expect(result).not.toContain(TOKEN);
    expect(result).toContain('403');
    expect(result).toContain('github.com/owner/repo.git');
  });

  it('strips every occurrence, not just the first', () => {
    const result = gw.redactSecrets(`${AUTHED} then again ${AUTHED}`);
    expect(result).not.toContain(TOKEN);
  });

  it('leaves text without credentials untouched', () => {
    const message = 'fatal: could not read from remote repository';
    expect(gw.redactSecrets(message)).toBe(message);
  });

  it('does not mistake an email address for credentials', () => {
    const message = 'Committer: Test <test@example.com>';
    expect(gw.redactSecrets(message)).toBe(message);
  });
});
