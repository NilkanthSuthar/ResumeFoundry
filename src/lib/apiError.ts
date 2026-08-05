import { NextResponse } from 'next/server';
import { ResumeNotFoundError, ResumeValidationError } from './resumeStore';

/**
 * One place to turn a thrown error into a response.
 *
 * Routes previously returned `error.message` with status 500 for everything,
 * so a missing resume, a malformed body, and a disk failure were
 * indistinguishable to the client — and internal messages leaked verbatim.
 */
export function errorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof ResumeNotFoundError) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
  }

  if (error instanceof ResumeValidationError) {
    return NextResponse.json(
      { error: 'Invalid resume data', details: error.issues },
      { status: 400 }
    );
  }

  console.error(`${context}:`, error);
  return NextResponse.json({ error: context }, { status: 500 });
}

/** Reads a JSON body, returning null rather than throwing on malformed input. */
export async function readJson<T = unknown>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export function badRequest(message: string, details?: unknown): NextResponse {
  return NextResponse.json({ error: message, details }, { status: 400 });
}

/** Pulls a readable message out of an `unknown` caught value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown error';
}
