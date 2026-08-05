import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata to find the resume
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeInfo = metadata.resumes.find((r: any) => r.id === id);
    
    if (!resumeInfo) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    // Read resume data
    const resumePath = path.join(resumesPath, resumeInfo.fileName);
    const resumeContent = await fs.readFile(resumePath, 'utf-8');
    const resume = JSON.parse(resumeContent);

    return NextResponse.json({ resume, name: resumeInfo.name, category: resumeInfo.category });
  } catch (error: any) {
    console.error('Error loading resume:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const updatedData = await request.json();
    
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata to find the resume
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeInfo = metadata.resumes.find((r: any) => r.id === id);
    
    if (!resumeInfo) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    // Update resume data
    const resumePath = path.join(resumesPath, resumeInfo.fileName);
    await fs.writeFile(resumePath, JSON.stringify(updatedData, null, 2));

    return NextResponse.json({ success: true, message: 'Resume updated' });
  } catch (error: any) {
    console.error('Error updating resume:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeIndex = metadata.resumes.findIndex((r: any) => r.id === id);
    
    if (resumeIndex === -1) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    const resumeInfo = metadata.resumes[resumeIndex];

    // Delete resume file
    const resumePath = path.join(resumesPath, resumeInfo.fileName);
    await fs.unlink(resumePath);

    // Delete PDF if exists
    const pdfPath = path.join(WORKSPACE_PATH, 'pdfs', resumeInfo.fileName.replace('.json', '.pdf'));
    try {
      await fs.unlink(pdfPath);
    } catch {
      // PDF doesn't exist, that's okay
    }

    // Update metadata
    metadata.resumes.splice(resumeIndex, 1);
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    return NextResponse.json({ success: true, message: 'Resume deleted' });
  } catch (error: any) {
    console.error('Error deleting resume:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

