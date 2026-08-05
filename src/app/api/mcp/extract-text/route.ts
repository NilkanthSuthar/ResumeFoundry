import { NextResponse } from 'next/server';
import { extractDocxText } from '@/lib/docxExtract';
import { badRequest, errorResponse } from '@/lib/apiError';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return badRequest('No file uploaded');
    }

    if (!file.name.toLowerCase().endsWith('.docx')) {
      return badRequest('File must be a .docx document');
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await extractDocxText(buffer, file.name);

    return NextResponse.json({
      success: true,
      text: result.text,
      method: result.method === 'mcp' ? 'MCP Word Document Server' : 'mammoth',
      ...(result.fallbackReason ? { warning: result.fallbackReason } : {}),
    });
  } catch (error) {
    return errorResponse(error, 'Failed to extract text from the document');
  }
}
