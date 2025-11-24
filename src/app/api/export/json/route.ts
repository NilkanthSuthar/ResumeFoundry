import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';

export async function POST(request: Request) {
  try {
    const { resumeId } = await request.json();

    if (!resumeId) {
      return NextResponse.json({ error: 'Resume ID required' }, { status: 400 });
    }

    const resumePath = path.join(WORKSPACE_PATH, 'resumes', `${resumeId}.json`);
    const resumeData = await fs.readFile(resumePath, 'utf-8');
    const data = JSON.parse(resumeData);

    // Create a formatted JSON string
    const jsonString = JSON.stringify(data, null, 2);

    // Return as downloadable file
    return new NextResponse(jsonString, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="resume-${resumeId}.json"`,
      },
    });
  } catch (error: any) {
    console.error('Error exporting JSON:', error);
    return NextResponse.json(
      { error: 'Failed to export JSON', details: error.message },
      { status: 500 }
    );
  }
}

