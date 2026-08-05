import { NextResponse } from 'next/server';
import { resolve } from '@/lib/resumeStore';
import { diffFile } from '@/lib/gitWorkspace';
import { badRequest, errorResponse } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);

    // VersionHistory sends commit1/commit2; VisualDiffViewer sends from/to.
    // Accepting both spellings means neither caller can be silently wrong —
    // the from/to variant used to 400 on every request.
    const from = searchParams.get('commit1') ?? searchParams.get('from');
    const to = searchParams.get('commit2') ?? searchParams.get('to');

    if (!from || !to) {
      return badRequest('Two commit hashes are required (commit1/commit2 or from/to)');
    }

    const { relPath } = await resolve(id);
    return NextResponse.json({ diff: await diffFile(from, to, relPath) });
  } catch (error) {
    return errorResponse(error, 'Failed to load diff');
  }
}
