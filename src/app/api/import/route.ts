import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { parseResumeWithGemini } from '@/lib/geminiClient';
import { formatDocxTextForParsing } from '@/lib/docxParser';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function POST(request: Request) {
  try {
    const { filename, extractedText, name, category } = await request.json();

    if (!extractedText) {
      return NextResponse.json({ error: 'Extracted text is required' }, { status: 400 });
    }

    // Format and parse with Gemini
    const formattedText = formatDocxTextForParsing(extractedText);
    const parsedData = await parseResumeWithGemini(formattedText);

    // Create resume in workspace
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    await fs.mkdir(resumesPath, { recursive: true });

    const id = uuidv4();
    const resumeName = name || parsedData.basics?.name || 'Imported Resume';
    const fileName = `${resumeName.toLowerCase().replace(/\s+/g, '-')}-${id.slice(0, 8)}.json`;
    const resumePath = path.join(resumesPath, fileName);

    // Save resume data
    await fs.writeFile(resumePath, JSON.stringify(parsedData, null, 2));

    // Update metadata
    let metadata: { resumes: any[] } = { resumes: [] };
    try {
      const metadataContent = await fs.readFile(metadataPath, 'utf-8');
      metadata = JSON.parse(metadataContent);
    } catch {
      // Metadata doesn't exist yet
    }

    metadata.resumes.push({
      id,
      name: resumeName,
      fileName,
      category: category || 'General',
      lastModified: new Date(),
      commits: 0,
      hasPDF: false
    });

    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    return NextResponse.json({ 
      id, 
      parsedData,
      message: 'Resume imported successfully' 
    });
  } catch (error: any) {
    console.error('Import error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

