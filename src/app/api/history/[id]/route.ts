import { NextResponse } from 'next/server';
import { resolve } from '@/lib/resumeStore';
import { logForFile } from '@/lib/gitWorkspace';
import { errorResponse } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const { meta, relPath } = await resolve(id);
    const commits = await logForFile(relPath);
    return NextResponse.json({ commits, fileName: meta.fileName });
  } catch (error) {
    return errorResponse(error, 'Failed to load history');
  }
}
