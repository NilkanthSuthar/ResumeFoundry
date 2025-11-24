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
    const commit1 = searchParams.get('commit1');
    const commit2 = searchParams.get('commit2');

    if (!commit1 || !commit2) {
      return NextResponse.json({ error: 'Both commit hashes required' }, { status: 400 });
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

    // Get diff
    const git = simpleGit(WORKSPACE_PATH);
    const diff = await git.diff([commit1, commit2, '--', `resumes/${resumeInfo.fileName}`]);

    return NextResponse.json({ diff });
  } catch (error: any) {
    console.error('Error fetching diff:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

