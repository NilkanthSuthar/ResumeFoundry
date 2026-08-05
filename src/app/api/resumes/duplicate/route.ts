import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function POST(request: Request) {
  try {
    const { sourceId, newName, newCategory } = await request.json();

    if (!sourceId || !newName) {
      return NextResponse.json({ error: 'Source ID and new name are required' }, { status: 400 });
    }

    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const sourceResume = metadata.resumes.find((r: any) => r.id === sourceId);
    
    if (!sourceResume) {
      return NextResponse.json({ error: 'Source resume not found' }, { status: 404 });
    }

    // Read source resume data
    const sourcePath = path.join(resumesPath, sourceResume.fileName);
    const sourceData = await fs.readFile(sourcePath, 'utf-8');

    // Create new resume
    const newId = uuidv4();
    const newFileName = `${newName.toLowerCase().replace(/\s+/g, '-')}-${newId.slice(0, 8)}.json`;
    const newPath = path.join(resumesPath, newFileName);

    // Write duplicated data
    await fs.writeFile(newPath, sourceData);

    // Add to metadata
    (metadata.resumes as any[]).push({
      id: newId,
      name: newName,
      fileName: newFileName,
      category: newCategory || sourceResume.category,
      lastModified: new Date(),
      commits: 0,
      hasPDF: false
    });

    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    return NextResponse.json({ id: newId, message: 'Resume duplicated successfully' });
  } catch (error: any) {
    console.error('Error duplicating resume:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

