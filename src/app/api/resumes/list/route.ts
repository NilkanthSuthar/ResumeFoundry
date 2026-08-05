import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

interface ResumeMetadata {
  id: string;
  name: string;
  fileName: string;
  category: string;
  lastModified: Date;
  commits: number;
  hasPDF: boolean;
}

export async function GET() {
  try {
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Ensure directory exists
    try {
      await fs.access(resumesPath);
    } catch {
      return NextResponse.json({ resumes: [] });
    }

    // Read metadata file
    let metadata: { resumes: ResumeMetadata[] } = { resumes: [] };
    try {
      const metadataContent = await fs.readFile(metadataPath, 'utf-8');
      metadata = JSON.parse(metadataContent);
    } catch {
      // Create metadata file if it doesn't exist
      await fs.writeFile(metadataPath, JSON.stringify({ resumes: [] }, null, 2));
    }

    // Check which resumes actually exist and have PDFs
    const files = await fs.readdir(resumesPath);
    const pdfPath = path.join(WORKSPACE_PATH, 'pdfs');
    let pdfFiles: string[] = [];
    
    try {
      pdfFiles = await fs.readdir(pdfPath);
    } catch {
      // PDF directory doesn't exist yet
    }

    const resumesWithStatus = await Promise.all(
      metadata.resumes.map(async (resume) => {
        const resumeFile = path.join(resumesPath, resume.fileName);
        try {
          const stats = await fs.stat(resumeFile);
          const pdfFileName = resume.fileName.replace('.json', '.pdf');
          const hasPDF = pdfFiles.includes(pdfFileName);
          
          return {
            ...resume,
            lastModified: stats.mtime,
            hasPDF,
          };
        } catch {
          return null;
        }
      })
    );

    const validResumes = resumesWithStatus.filter((r) => r !== null);

    return NextResponse.json({ resumes: validResumes });
  } catch (error: any) {
    console.error('Error listing resumes:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

