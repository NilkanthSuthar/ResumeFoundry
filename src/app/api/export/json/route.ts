import { NextResponse } from 'next/server';
import { read, resolve } from '@/lib/resumeStore';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

export async function POST(request: Request) {
  try {
    const body = await readJson<{ resumeId?: string }>(request);
    const resumeId = body?.resumeId?.trim();

    if (!resumeId) {
      return badRequest('Resume ID is required');
    }

    // Previously read `resumes/${resumeId}.json`, which is not how files are
    // named — this route failed for every resume ever created.
    const { meta } = await resolve(resumeId);
    const data = await read(resumeId);
    const fileName = meta.fileName;

    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    return errorResponse(error, 'Failed to export JSON');
  }
}
