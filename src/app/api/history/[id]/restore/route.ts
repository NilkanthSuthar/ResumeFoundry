import { NextResponse } from 'next/server';
import simpleGit from 'simple-git';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { commit } = await request.json();

    if (!commit) {
      return NextResponse.json({ error: 'Commit hash required' }, { status: 400 });
    }

    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata to find the resume
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeInfo = metadata.resumes.find((r: any) => r.id === id);
    
    if (!resumeInfo) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    // Restore from commit
    const git = simpleGit(WORKSPACE_PATH);
    await git.checkout([commit, '--', `resumes/${resumeInfo.fileName}`]);

    // Also try to restore PDF if it exists
    try {
      const pdfFileName = resumeInfo.fileName.replace('.json', '.pdf');
      await git.checkout([commit, '--', `pdfs/${pdfFileName}`]);
    } catch {
      // PDF doesn't exist in that commit, that's okay
    }

    return NextResponse.json({ success: true, message: 'Resume restored successfully' });
  } catch (error: any) {
    console.error('Error restoring resume:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

