import { NextResponse } from 'next/server';
import { resolve } from '@/lib/resumeStore';
import { showBinary } from '@/lib/gitWorkspace';
import { badRequest, errorResponse } from '@/lib/apiError';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const commit = new URL(request.url).searchParams.get('commit');

    if (!commit) {
      return badRequest('Commit hash is required');
    }

    const { pdfRelPath, meta } = await resolve(id);
    const fileName = meta.fileName.replace(/\.json$/, '.pdf');

    let pdf: Buffer;
    try {
      // showBinary, not showText: simple-git decodes output as UTF-8, which
      // corrupts every non-ASCII byte in a PDF.
      pdf = await showBinary(commit, pdfRelPath);
    } catch {
      return NextResponse.json(
        { error: 'No PDF was committed at that version' },
        { status: 404 }
      );
    }

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(pdf.byteLength),
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    return errorResponse(error, 'Failed to download that PDF');
  }
}
