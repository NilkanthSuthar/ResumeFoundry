import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!file.name.endsWith('.docx')) {
      return NextResponse.json({ error: 'File must be a .docx file' }, { status: 400 });
    }

    // Save file temporarily so MCP can access it
    const tempDir = path.join(os.tmpdir(), 'resume-vc-uploads');
    await fs.mkdir(tempDir, { recursive: true });
    
    const tempFilePath = path.join(tempDir, file.name);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.writeFile(tempFilePath, buffer);

    // Return the temp file path for MCP to access
    return NextResponse.json({ 
      tempFilePath,
      fileName: file.name,
      fileSize: file.size,
      message: 'File uploaded successfully. Use MCP to extract text.'
    });

  } catch (error: any) {
    console.error('File upload error:', error);
    return NextResponse.json({ 
      error: `Failed to upload file: ${error.message}` 
    }, { status: 500 });
  }
}

