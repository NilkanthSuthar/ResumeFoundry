import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

const defaultResumeData = {
  basics: {
    name: 'Your Name',
    email: 'your.email@example.com',
    phone: '+1234567890',
    url: 'yourwebsite.com',
    summary: 'A brief summary about yourself',
    location: 'City, Country',
    profiles: []
  },
  work: [],
  education: [],
  skills: [],
  projects: []
};

export async function POST(request: Request) {
  try {
    const { name, category } = await request.json();

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    const metadataPath = path.join(resumesPath, '.metadata.json');

    // Ensure directory exists
    await fs.mkdir(resumesPath, { recursive: true });

    const id = uuidv4();
    const fileName = `${name.toLowerCase().replace(/\s+/g, '-')}-${id.slice(0, 8)}.json`;
    const resumePath = path.join(resumesPath, fileName);

    // Create resume file
    await fs.writeFile(resumePath, JSON.stringify(defaultResumeData, null, 2));

    // Update metadata
    let metadata: { resumes: any[] } = { resumes: [] };
    try {
      const metadataContent = await fs.readFile(metadataPath, 'utf-8');
      metadata = JSON.parse(metadataContent);
    } catch {
      // Metadata doesn't exist yet
    }

    metadata.resumes.push({
      id,
      name,
      fileName,
      category: category || 'General',
      lastModified: new Date(),
      commits: 0,
      hasPDF: false
    });

    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    return NextResponse.json({ id, message: 'Resume created successfully' });
  } catch (error: any) {
    console.error('Error creating resume:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

