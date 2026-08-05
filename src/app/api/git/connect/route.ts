import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/apiError';
import { redactSecrets } from '@/lib/gitWorkspace';
import simpleGit from 'simple-git';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function POST(request: Request) {
  try {
    const { repoUrl, branch, token } = await request.json();

    if (!repoUrl || !branch || !token) {
      return NextResponse.json(
        { error: 'Missing required fields: repoUrl, branch, token' },
        { status: 400 }
      );
    }

    // Ensure workspace directory exists
    await fs.mkdir(WORKSPACE_PATH, { recursive: true });

    // Check if repo is already cloned
    const repoPath = path.join(WORKSPACE_PATH);
    const git = simpleGit(repoPath);
    
    try {
      const isRepo = await git.checkIsRepo();
      
      if (isRepo) {
        // Repo exists, try to pull latest
        await git.fetch();
        await git.pull('origin', branch);
        
        return NextResponse.json({
          success: true,
          message: 'Connected to existing repository and pulled latest changes',
          repoPath: WORKSPACE_PATH
        });
      }
    } catch {
      // Not a repo, check if directory has files
      try {
        const files = await fs.readdir(repoPath);
        if (files.length > 0) {
          // Directory exists but is not a repo, clean it up
          await fs.rm(repoPath, { recursive: true, force: true });
          await fs.mkdir(repoPath, { recursive: true });
        }
      } catch {
        // Directory doesn't exist or can't be read, that's fine
      }
    }

    // Clone or initialize the repository with authentication
    const authUrl = repoUrl.replace('https://', `https://${token}@`);
    
    try {
      let isNewRepo = false;
      
      // Try to clone the repository
      try {
        await git.clone(authUrl, repoPath, ['--branch', branch]);
      } catch (cloneError: unknown) {
        const errorMsg = errorMessage(cloneError);
        
        // Check if it's an empty repository
        if (errorMsg.includes('does not have any commits') || 
            errorMsg.includes('Remote branch') || 
            errorMsg.includes('not found') ||
            errorMsg.includes('empty repository')) {
          
          // Repository is empty, initialize it locally
          isNewRepo = true;
          
          // Create directory and initialize git
          await fs.mkdir(repoPath, { recursive: true });
          const localGit = simpleGit(repoPath);
          await localGit.init();
          
          // Add remote
          await localGit.addRemote('origin', authUrl);
          
        } else {
          // Some other error occurred
          throw cloneError;
        }
      }
      
      // Now we have a git repository (either cloned or initialized)
      const localGit = simpleGit(repoPath);
      
      // Initialize directory structure
      await fs.mkdir(path.join(repoPath, 'resumes'), { recursive: true });
      await fs.mkdir(path.join(repoPath, 'pdfs'), { recursive: true });
      
      // Create README
      const readmePath = path.join(repoPath, 'README.md');
      const readmeContent = `# Resume Version Control

This repository contains your version-controlled resumes.

## Structure

- \`resumes/\` - JSON resume files
- \`pdfs/\` - Generated PDF resumes
- \`resumes/.metadata.json\` - Resume metadata

## Usage

Managed by Resume Version Control application.
`;
      await fs.writeFile(readmePath, readmeContent);
      
      // Create metadata file
      const metadataPath = path.join(repoPath, 'resumes', '.metadata.json');
      await fs.writeFile(metadataPath, JSON.stringify({ resumes: [] }, null, 2));
      
      // Create .gitignore
      const gitignorePath = path.join(repoPath, '.gitignore');
      await fs.writeFile(gitignorePath, '# Add any files you want to ignore\n');
      
      // Stage all files
      await localGit.add('.');
      
      // Commit initial structure
      await localGit.commit('Initialize resume repository structure');
      
      // Create and checkout branch if needed
      if (isNewRepo) {
        try {
          await localGit.checkoutBranch(branch, branch);
        } catch {
          // Branch might already exist or be current
        }
      }
      
      // Push to remote
      try {
        await localGit.push('origin', branch, ['--set-upstream']);
      } catch (pushError: unknown) {
        // The authenticated remote URL appears in git's own error text, so
        // every one of these messages is scrubbed before it reaches a log.
        console.error('Push error:', redactSecrets(errorMessage(pushError)));
        // Try force push for new repos
        if (isNewRepo) {
          try {
            await localGit.push('origin', branch, ['--set-upstream', '--force']);
          } catch (forcePushError) {
            console.error(
              'Force push also failed:',
              redactSecrets(errorMessage(forcePushError))
            );
          }
        }
      }

      return NextResponse.json({
        success: true,
        message: isNewRepo ? 'Successfully initialized new repository' : 'Successfully connected to repository',
        repoPath: WORKSPACE_PATH
      });
    } catch (error: unknown) {
      const detail = redactSecrets(errorMessage(error));
      console.error('Repository initialization error:', detail);
      return NextResponse.json(
        { error: `Failed to initialize repository: ${detail}` },
        { status: 500 }
      );
    }

  } catch (error: unknown) {
    const detail = redactSecrets(errorMessage(error));
    console.error('Git connection error:', detail);
    return NextResponse.json({ error: `Connection failed: ${detail}` }, { status: 500 });
  }
}

