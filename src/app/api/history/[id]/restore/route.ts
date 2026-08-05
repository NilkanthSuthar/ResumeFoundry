import { NextResponse } from 'next/server';
import { resolve } from '@/lib/resumeStore';
import { restore } from '@/lib/gitWorkspace';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body = await readJson<{ commit?: string }>(request);
    const commit = body?.commit?.trim();

    if (!commit) {
      return badRequest('Commit hash is required');
    }

    const { meta, relPath, pdfRelPath } = await resolve(id);

    // restore() commits the revert rather than leaving it staged, so the
    // working tree stays clean and the next save does not sweep the revert
    // into an unrelated commit.
    const result = await restore(
      commit,
      [relPath, pdfRelPath],
      `Restore ${meta.name} to ${commit.slice(0, 7)}`
    );

    return NextResponse.json({
      success: true,
      committed: result.committed,
      pushed: result.pushed,
      message: result.committed
        ? 'Restored and committed'
        : 'That version matches the current content — nothing to restore',
    });
  } catch (error) {
    return errorResponse(error, 'Failed to restore that version');
  }
}
