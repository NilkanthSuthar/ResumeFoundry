import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { parseResume, patchMeta, resolve } from '@/lib/resumeStore';
import { commit } from '@/lib/gitWorkspace';
import { generatePDF } from '@/lib/pdfGenerator';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

export async function POST(request: Request) {
  try {
    const body = await readJson<{ resumeId?: string; data?: unknown }>(request);
    const resumeId = body?.resumeId?.trim();

    if (!resumeId || body?.data === undefined) {
      return badRequest('Resume ID and data are required');
    }

    const data = parseResume(body.data);
    const { meta, relPath, pdfAbsPath, pdfRelPath } = await resolve(resumeId);

    await fs.mkdir(path.dirname(pdfAbsPath), { recursive: true });
    await generatePDF(data, pdfAbsPath);
    await patchMeta(resumeId, { hasPDF: true });

    const result = await commit(
      [relPath, pdfRelPath],
      `Update ${meta.name} (JSON + PDF)`
    );

    if (result.committed) {
      await patchMeta(resumeId, { commits: (meta.commits || 0) + 1 });
    }

    return NextResponse.json({
      success: true,
      committed: result.committed,
      pushed: result.pushed,
      pdfPath: pdfRelPath,
      message: !result.committed
        ? 'PDF generated — no changes to commit'
        : result.pushed
          ? 'PDF generated, committed, and pushed'
          : 'PDF generated and committed locally — push to the remote failed',
    });
  } catch (error) {
    return errorResponse(error, 'Failed to generate PDF');
  }
}
