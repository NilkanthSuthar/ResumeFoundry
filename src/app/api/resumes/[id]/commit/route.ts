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
    const { message } = await request.json();
    
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Read metadata to find the resume
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeInfo = metadata.resumes.find((r: any) => r.id === id);
    
    if (!resumeInfo) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    // Git operations
    const git = simpleGit(WORKSPACE_PATH);
    
    // Add the resume file
    await git.add(`resumes/${resumeInfo.fileName}`);
    
    // Check if there are changes to commit
    const status = await git.status();
    
    if (status.modified.length > 0 || status.not_added.length > 0 || status.created.length > 0) {
      await git.commit(message || `Update ${resumeInfo.name}`);
      
      // Increment commit count
      resumeInfo.commits = (resumeInfo.commits || 0) + 1;
      await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
      
      // Try to push
      try {
        const remotes = await git.getRemotes();
        if (remotes.some(r => r.name === 'origin')) {
          const branch = await git.branchLocal();
          await git.push('origin', branch.current);
        }
      } catch (pushError) {
        console.error('Push failed:', pushError);
        return NextResponse.json({ 
          success: true, 
          warning: 'Committed locally but failed to push to remote' 
        });
      }
      
      return NextResponse.json({ success: true, message: 'Changes committed and pushed' });
    }
    
    return NextResponse.json({ success: true, message: 'No changes to commit' });
  } catch (error: any) {
    console.error('Error committing changes:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

