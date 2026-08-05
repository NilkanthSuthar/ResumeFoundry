import { NextResponse } from 'next/server';
import { read, remove, resolve, write } from '@/lib/resumeStore';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const { meta } = await resolve(id);
    const resume = await read(id);
    return NextResponse.json({
      resume,
      name: meta.name,
      category: meta.category,
    });
  } catch (error) {
    return errorResponse(error, 'Failed to load resume');
  }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body = await readJson(request);

    if (body === null) {
      return badRequest('Request body must be valid JSON');
    }

    // write() validates before touching disk, so a malformed autosave cannot
    // overwrite good data with garbage.
    const { meta } = await write(id, body);
    return NextResponse.json({ success: true, lastModified: meta.lastModified });
  } catch (error) {
    return errorResponse(error, 'Failed to save resume');
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const meta = await remove(id);
    return NextResponse.json({ success: true, name: meta.name });
  } catch (error) {
    return errorResponse(error, 'Failed to delete resume');
  }
}
