import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import simpleGit from 'simple-git';
import { generatePDF } from '@/lib/pdfGenerator';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function POST(request: Request) {
  try {
    const { resumeId, data } = await request.json();

    if (!resumeId || !data) {
      return NextResponse.json({ error: 'Resume ID and data required' }, { status: 400 });
    }

    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');
    const pdfsPath = path.join(WORKSPACE_PATH, 'pdfs');

    // Ensure PDFs directory exists
    await fs.mkdir(pdfsPath, { recursive: true });

    // Read metadata to find the resume
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    
    const resumeInfo = metadata.resumes.find((r: any) => r.id === resumeId);
    
    if (!resumeInfo) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    // Generate PDF
    const pdfFileName = resumeInfo.fileName.replace('.json', '.pdf');
    const pdfPath = path.join(pdfsPath, pdfFileName);
    
    await generatePDF(data, pdfPath);

    // Update metadata to mark PDF as available
    resumeInfo.hasPDF = true;
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    // Commit both JSON and PDF to Git
    const git = simpleGit(WORKSPACE_PATH);
    await git.add([`resumes/${resumeInfo.fileName}`, `pdfs/${pdfFileName}`]);
    
    const status = await git.status();
    
    if (status.modified.length > 0 || status.not_added.length > 0 || status.created.length > 0) {
      await git.commit(`Update ${resumeInfo.name} (JSON + PDF)`);
      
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
          warning: 'PDF generated and committed locally but failed to push to remote',
          pdfPath: pdfFileName
        });
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: 'PDF generated and committed successfully',
      pdfPath: pdfFileName
    });
  } catch (error: any) {
    console.error('PDF generation error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

