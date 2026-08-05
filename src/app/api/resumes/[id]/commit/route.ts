import { NextResponse } from 'next/server';
import { patchMeta, resolve } from '@/lib/resumeStore';
import { commit } from '@/lib/gitWorkspace';
import { errorResponse, readJson } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body = await readJson<{ message?: string }>(request);
    const { meta, relPath } = await resolve(id);

    const result = await commit(
      [relPath],
      body?.message?.trim() || `Update ${meta.name}`
    );

    if (!result.committed) {
      return NextResponse.json({
        success: true,
        committed: false,
        message: 'No changes to commit',
      });
    }

    await patchMeta(id, { commits: (meta.commits || 0) + 1 });

    return NextResponse.json({
      success: true,
      committed: true,
      pushed: result.pushed,
      message: result.pushed
        ? 'Changes committed and pushed'
        : 'Committed locally — push to the remote failed',
      ...(result.pushError ? { warning: result.pushError } : {}),
    });
  } catch (error) {
    return errorResponse(error, 'Failed to commit changes');
  }
}
