import { NextResponse } from 'next/server';
import simpleGit from 'simple-git';
import path from 'path';

const REPO_PATH = process.cwd(); // Or a specific subfolder if we want to isolate the resume repo
const git = simpleGit(REPO_PATH);

export async function POST(request: Request) {
  try {
    const { message } = await request.json();
    
    // Check if git is initialized
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      await git.init();
      // User needs to configure remote manually or we provide a way
    }

    await git.add('data/resume.json');
    const status = await git.status();
    
    if (status.modified.length > 0 || status.not_added.length > 0) {
      await git.commit(message || `Update resume ${new Date().toISOString()}`);
      
      // Try to push if remote exists
      const remotes = await git.getRemotes();
      if (remotes.some(r => r.name === 'origin')) {
        try {
            await git.push('origin', 'main'); // Assumption: main branch
        } catch (pushError) {
            console.error("Push failed:", pushError);
            return NextResponse.json({ success: true, warning: "Committed but failed to push. Check remote auth." });
        }
      }
      
      return NextResponse.json({ success: true, message: "Committed successfully" });
    }

    return NextResponse.json({ success: true, message: "No changes to commit" });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Git operation failed' }, { status: 500 });
  }
}

