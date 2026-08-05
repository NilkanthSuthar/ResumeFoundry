import { NextResponse } from 'next/server';
import { list } from '@/lib/resumeStore';
import { errorResponse } from '@/lib/apiError';

export async function GET() {
  try {
    return NextResponse.json({ resumes: await list() });
  } catch (error) {
    return errorResponse(error, 'Failed to list resumes');
  }
}
