import { NextResponse } from 'next/server';
import { create } from '@/lib/resumeStore';
import { parseResumeWithGemini } from '@/lib/geminiClient';
import { formatDocxTextForParsing } from '@/lib/docxParser';
import { badRequest, errorResponse, readJson } from '@/lib/apiError';

export async function POST(request: Request) {
  try {
    const body = await readJson<{
      extractedText?: string;
      name?: string;
      category?: string;
    }>(request);

    const extractedText = body?.extractedText?.trim();
    if (!extractedText) {
      return badRequest('Extracted text is required');
    }

    const parsedData = await parseResumeWithGemini(
      formatDocxTextForParsing(extractedText)
    );

    const meta = await create({
      name: body?.name?.trim() || parsedData.basics.name || 'Imported Resume',
      category: body?.category,
      data: parsedData,
    });

    return NextResponse.json({
      id: meta.id,
      parsedData,
      message: 'Resume imported successfully',
    });
  } catch (error) {
    return errorResponse(error, 'Failed to import resume');
  }
}
