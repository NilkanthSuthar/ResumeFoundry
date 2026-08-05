import { NextResponse } from 'next/server';
import { parseResume, resolve } from '@/lib/resumeStore';
import { showText } from '@/lib/gitWorkspace';
import { badRequest, errorResponse } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const commit = new URL(request.url).searchParams.get('commit');

    if (!commit) {
      return badRequest('Commit hash is required');
    }

    // This route used to read `resumes/${id}.json` directly. Files are stored
    // as `<slug>-<id8>.json`, so it 500'd on every request; resolve() is the
    // only correct way to get from an id to a path.
    const { relPath } = await resolve(id);
    return NextResponse.json(parseResume(JSON.parse(await showText(commit, relPath))));
  } catch (error) {
    return errorResponse(error, 'Failed to load that version');
  }
}
