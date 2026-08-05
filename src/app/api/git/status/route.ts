import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/apiError';
import { redactCredentials } from '@/lib/gitWorkspace';
import simpleGit from 'simple-git';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function GET() {
  try {
    const repoPath = path.join(WORKSPACE_PATH);
    
    // Check if workspace exists
    try {
      await fs.access(repoPath);
    } catch {
      return NextResponse.json({
        isConnected: false,
        message: 'No repository connected'
      });
    }

    const git = simpleGit(repoPath);
    
    // Check if it's a valid git repo
    const isRepo = await git.checkIsRepo();
    
    if (!isRepo) {
      return NextResponse.json({
        isConnected: false,
        message: 'Workspace exists but is not a git repository'
      });
    }

    // Get repo info
    const remotes = await git.getRemotes(true);
    const branch = await git.branchLocal();
    const status = await git.status();

    // Count resumes
    const resumesPath = path.join(repoPath, 'resumes');
    let resumeCount = 0;
    
    try {
      const files = await fs.readdir(resumesPath);
      resumeCount = files.filter(f => f.endsWith('.json') && f !== '.metadata.json').length;
    } catch {
      resumeCount = 0;
    }

    return NextResponse.json({
      isConnected: true,
      repoUrl: redactCredentials(remotes[0]?.refs?.fetch),
      currentBranch: branch.current,
      resumeCount,
      hasUncommittedChanges: !status.isClean(),
      message: 'Repository connected'
    });

  } catch (error: unknown) {
    console.error('Status check error:', error);
    return NextResponse.json({
      isConnected: false,
      error: errorMessage(error)
    }, { status: 500 });
  }
}

