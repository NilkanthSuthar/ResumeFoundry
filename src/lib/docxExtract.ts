import mammoth from 'mammoth';

/**
 * DOCX text extraction with two paths.
 *
 * The MCP Word Document Server gives richer structure, but it needs Python and
 * a running bridge process. `mammoth` needs neither. The health endpoint has
 * always claimed a "mammoth.js fallback" existed; this is it — before now,
 * mammoth was an installed dependency that nothing imported, and a stopped
 * bridge meant import simply failed.
 */

export type ExtractionMethod = 'mcp' | 'mammoth';

export interface ExtractionResult {
  text: string;
  method: ExtractionMethod;
  /** Why MCP was skipped or failed, when the fallback was used. */
  fallbackReason?: string;
}

export function mcpEnabled(): boolean {
  return process.env.USE_MCP === 'true';
}

function proxyUrl(): string {
  return process.env.MCP_PROXY_URL || 'http://localhost:3001';
}

async function extractWithMCP(buffer: Buffer, fileName: string): Promise<string> {
  const response = await fetch(`${proxyUrl()}/extract-text`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': fileName,
    },
    body: new Uint8Array(buffer),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail?.error || `MCP bridge returned ${response.status}`);
  }

  const payload = await response.json();
  if (!payload?.text?.trim()) {
    throw new Error('MCP bridge returned no text');
  }
  return payload.text;
}

async function extractWithMammoth(buffer: Buffer): Promise<string> {
  const { value } = await mammoth.extractRawText({ buffer });
  if (!value?.trim()) {
    throw new Error('No text found in document');
  }
  return value;
}

export async function extractDocxText(
  buffer: Buffer,
  fileName: string
): Promise<ExtractionResult> {
  if (mcpEnabled()) {
    try {
      return { text: await extractWithMCP(buffer, fileName), method: 'mcp' };
    } catch (error) {
      const fallbackReason = error instanceof Error ? error.message : String(error);
      console.warn(`MCP extraction failed, falling back to mammoth: ${fallbackReason}`);
      return {
        text: await extractWithMammoth(buffer),
        method: 'mammoth',
        fallbackReason,
      };
    }
  }

  return { text: await extractWithMammoth(buffer), method: 'mammoth' };
}
