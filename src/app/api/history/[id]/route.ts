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
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata to find the resume
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeInfo = metadata.resumes.find((r: any) => r.id === id);
    
    if (!resumeInfo) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    // Get git log for this resume
    const git = simpleGit(WORKSPACE_PATH);
    const log = await git.log({
      file: `resumes/${resumeInfo.fileName}`,
      maxCount: 50,
    });

    const commits = log.all.map((commit) => ({
      hash: commit.hash,
      message: commit.message,
      date: commit.date,
      author: commit.author_name,
      email: commit.author_email,
    }));

    return NextResponse.json({ commits, fileName: resumeInfo.fileName });
  } catch (error: any) {
    console.error('Error fetching history:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

