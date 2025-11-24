import { NextResponse } from 'next/server';
import simpleGit from 'simple-git';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const commit = searchParams.get('commit');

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

    // Get PDF from commit
    const git = simpleGit(WORKSPACE_PATH);
    const pdfFileName = resumeInfo.fileName.replace('.json', '.pdf');
    
    try {
      const pdfContent = await git.show([`${commit}:pdfs/${pdfFileName}`]);
      
      // Return PDF as binary
      return new NextResponse(pdfContent, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${pdfFileName}"`,
        },
      });
    } catch (error) {
      return NextResponse.json({ error: 'PDF not found in this commit' }, { status: 404 });
    }
  } catch (error: any) {
    console.error('Error fetching PDF:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

