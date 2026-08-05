import { NextResponse } from 'next/server';
import { create } from '@/lib/resumeStore';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

export async function POST(request: Request) {
  try {
    const body = await readJson<{ name?: string; category?: string }>(request);
    const name = body?.name?.trim();

    if (!name) {
      return badRequest('Name is required');
    }

    const meta = await create({ name, category: body?.category });
    return NextResponse.json({ id: meta.id, resume: meta });
  } catch (error) {
    return errorResponse(error, 'Failed to create resume');
  }
}
