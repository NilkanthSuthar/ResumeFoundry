import { NextResponse } from 'next/response';
import simpleGit from 'simple-git';
import path from 'path';
import fs from 'fs/promises';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const commit = searchParams.get('commit');

    if (!commit) {
      return NextResponse.json({ error: 'Commit hash required' }, { status: 400 });
    }

    const git = simpleGit(WORKSPACE_PATH);
    const resumePath = `resumes/${id}.json`;

    // Get file content at specific commit
    const fileContent = await git.show([`${commit}:${resumePath}`]);
    const resumeData = JSON.parse(fileContent);

    return NextResponse.json(resumeData);
  } catch (error: any) {
    console.error('Error fetching version:', error);
    return NextResponse.json(
      { error: 'Failed to fetch version', details: error.message },
      { status: 500 }
    );
  }
}

