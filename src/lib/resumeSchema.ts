import { z } from 'zod';

/**
 * Runtime counterpart to the interfaces in @/types/resume.
 *
 * These schemas guard every boundary where resume data enters the system:
 * PUT bodies, DOCX imports, and — most importantly — Gemini output, which is
 * model-generated JSON that was previously parsed and written to disk unchecked.
 *
 * Parsing is deliberately lenient about absent optional fields and strict about
 * the shape of present ones. A resume missing a phone number is ordinary; a
 * resume whose `work` is an object rather than an array is corrupt.
 */

/**
 * An optional string where blank means absent.
 *
 * Form inputs always submit a string, so an untouched field arrives as `''`.
 * Storing that adds a key to the file and leaves it there forever — and
 * clearing a field would otherwise read as "set to empty" rather than "removed".
 * Normalising here keeps saved resumes to the fields that actually carry
 * content, which is what makes the committed diffs readable.
 */
const optionalText = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value.trim() === '' ? undefined : value));

export const ResumeProfileSchema = z.object({
  network: z.string(),
  username: z.string().default(''),
  url: z.string(),
});

export const ResumeBasicsSchema = z.object({
  name: z.string(),
  email: z.string(),
  phone: optionalText,
  url: optionalText,
  summary: optionalText,
  location: optionalText,
  profiles: z.array(ResumeProfileSchema).optional(),
});

export const ResumeWorkSchema = z.object({
  id: z.string(),
  company: z.string(),
  position: z.string(),
  website: optionalText,
  startDate: z.string(),
  endDate: optionalText,
  location: optionalText,
  // No `.default('')` on scalars: materializing an absent field as an empty
  // string adds a key to every entry on the next save. In an app whose point is
  // legible diffs of resume changes, that is permanent noise. Arrays keep their
  // defaults because downstream code iterates them.
  summary: optionalText,
  highlights: z.array(z.string()).default([]),
});

export const ResumeEducationSchema = z.object({
  id: z.string(),
  institution: z.string(),
  area: z.string(),
  studyType: z.string(),
  startDate: z.string(),
  endDate: optionalText,
  score: optionalText,
  courses: z.array(z.string()).optional(),
});

export const ResumeProjectSchema = z.object({
  name: z.string(),
  description: z.string(),
  url: optionalText,
  keywords: z.array(z.string()).optional(),
});

export const ResumeSkillSchema = z.object({
  name: z.string(),
  level: optionalText,
  keywords: z.array(z.string()).default([]),
});

export const ResumeDataSchema = z.object({
  basics: ResumeBasicsSchema,
  work: z.array(ResumeWorkSchema).default([]),
  education: z.array(ResumeEducationSchema).default([]),
  skills: z.array(ResumeSkillSchema).default([]),
  projects: z.array(ResumeProjectSchema).optional(),
});

export const ResumeMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  fileName: z.string(),
  category: z.string().default('General'),
  lastModified: z.union([z.string(), z.date()]).transform((value) => new Date(value)),
  commits: z.number().default(0),
  hasPDF: z.boolean().default(false),
});

export const MetadataFileSchema = z.object({
  resumes: z.array(ResumeMetaSchema).default([]),
});

export type ResumeMeta = z.infer<typeof ResumeMetaSchema>;

/**
 * Collapses a ZodError into "field.path: message" lines. Callers put this in a
 * 400 response so the client learns which field was wrong, while the raw error
 * stays in the server log.
 */
export function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
