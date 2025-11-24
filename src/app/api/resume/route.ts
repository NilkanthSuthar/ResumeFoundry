import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { ResumeData } from '@/types/resume';

const DATA_FILE = path.join(process.cwd(), 'data', 'resume.json');

export async function GET() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return NextResponse.json(JSON.parse(data));
  } catch (error) {
    return NextResponse.json({ error: 'Failed to load resume data' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: ResumeData = await request.json();
    await fs.writeFile(DATA_FILE, JSON.stringify(body, null, 2));
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to save resume data' }, { status: 500 });
  }
}

