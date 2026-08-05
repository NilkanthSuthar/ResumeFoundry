import { NextResponse } from 'next/server';
import { duplicate } from '@/lib/resumeStore';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

export async function POST(request: Request) {
  try {
    const body = await readJson<{
      sourceId?: string;
      newName?: string;
      newCategory?: string;
    }>(request);

    const sourceId = body?.sourceId?.trim();
    const newName = body?.newName?.trim();

    if (!sourceId || !newName) {
      return badRequest('sourceId and newName are required');
    }

    const meta = await duplicate(sourceId, {
      name: newName,
      category: body?.newCategory,
    });
    return NextResponse.json({ id: meta.id, resume: meta });
  } catch (error) {
    return errorResponse(error, 'Failed to duplicate resume');
  }
}
