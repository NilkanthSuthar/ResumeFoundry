import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The MCP bridge and mammoth are both stubbed here. What matters is the routing
 * decision between them — which path runs, and whether a bridge failure ends
 * the import or quietly falls back.
 */
const extractRawText = vi.fn();

vi.mock('mammoth', () => ({
  default: { extractRawText: (...args: unknown[]) => extractRawText(...args) },
}));

let extract: typeof import('@/lib/docxExtract');
const buffer = Buffer.from('not really a docx');

beforeEach(async () => {
  vi.resetModules();
  extractRawText.mockReset();
  extractRawText.mockResolvedValue({ value: 'text from mammoth' });
  extract = await import('@/lib/docxExtract');
});

afterEach(() => {
  delete process.env.USE_MCP;
  vi.unstubAllGlobals();
});

describe('mcpEnabled', () => {
  it('is false unless USE_MCP is exactly "true"', () => {
    expect(extract.mcpEnabled()).toBe(false);
    process.env.USE_MCP = 'yes';
    expect(extract.mcpEnabled()).toBe(false);
    process.env.USE_MCP = 'true';
    expect(extract.mcpEnabled()).toBe(true);
  });
});

describe('extractDocxText with MCP disabled', () => {
  it('uses mammoth without contacting the bridge', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const result = await extract.extractDocxText(buffer, 'resume.docx');

    expect(result.method).toBe('mammoth');
    expect(result.text).toBe('text from mammoth');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('throws when the document yields no text', async () => {
    extractRawText.mockResolvedValue({ value: '   ' });
    await expect(extract.extractDocxText(buffer, 'resume.docx')).rejects.toThrow(
      /No text found/
    );
  });
});

describe('extractDocxText with MCP enabled', () => {
  beforeEach(() => {
    process.env.USE_MCP = 'true';
  });

  it('uses the bridge when it responds', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ text: 'text from mcp' }),
      })
    );

    const result = await extract.extractDocxText(buffer, 'resume.docx');
    expect(result.method).toBe('mcp');
    expect(result.text).toBe('text from mcp');
    expect(extractRawText).not.toHaveBeenCalled();
  });

  it('falls back to mammoth when the bridge is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    const result = await extract.extractDocxText(buffer, 'resume.docx');

    expect(result.method).toBe('mammoth');
    expect(result.text).toBe('text from mammoth');
    expect(result.fallbackReason).toContain('ECONNREFUSED');
  });

  it('falls back when the bridge returns an error status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: 'bridge exploded' }),
      })
    );

    const result = await extract.extractDocxText(buffer, 'resume.docx');
    expect(result.method).toBe('mammoth');
    expect(result.fallbackReason).toBe('bridge exploded');
  });

  it('falls back when the bridge returns empty text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: '  ' }) })
    );

    const result = await extract.extractDocxText(buffer, 'resume.docx');
    expect(result.method).toBe('mammoth');
    expect(result.fallbackReason).toContain('no text');
  });

  it('surfaces the failure when both paths fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('bridge down')));
    extractRawText.mockRejectedValue(new Error('mammoth also failed'));

    await expect(extract.extractDocxText(buffer, 'resume.docx')).rejects.toThrow(
      /mammoth also failed/
    );
  });
});
