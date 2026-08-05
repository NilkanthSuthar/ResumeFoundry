import { describe, expect, it } from 'vitest';
import { ResumeDataSchema } from '@/lib/resumeSchema';
import { parseResume } from '@/lib/resumeStore';

/**
 * Guards the shape of what a save actually persists.
 *
 * Two failures found by running the app rather than the suite:
 *
 * 1. A save that arrived without `projects` silently erased both of them.
 *    Sections are collapsed by default, so their inputs are unmounted and a
 *    partial form emission omits them entirely. Nothing downstream noticed.
 * 2. Empty inputs were stored as `""`, adding keys to the file on every save
 *    and turning a one-field edit into a whole-file diff.
 */

const full = {
  basics: {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    location: 'Burlington, ON',
  },
  work: [
    {
      id: '1',
      company: 'C',
      position: 'P',
      startDate: 'Jan 2020',
      highlights: ['did a thing'],
    },
  ],
  education: [
    { id: '1', institution: 'I', area: 'A', studyType: 'BSc', startDate: 'Sep 2019' },
  ],
  skills: [{ name: 'Languages', keywords: ['TypeScript'] }],
  projects: [{ name: 'VisionAI', description: 'A service.' }],
};

describe('what a save persists', () => {
  it('round-trips every section unchanged', () => {
    const parsed = parseResume(full);
    expect(parsed.projects).toHaveLength(1);
    expect(parsed.skills).toHaveLength(1);
    expect(parsed.work).toHaveLength(1);
    expect(parsed.education).toHaveLength(1);
  });

  it('serializes to JSON without dropping projects', () => {
    const written = JSON.parse(JSON.stringify(parseResume(full)));
    expect(written.projects).toHaveLength(1);
    expect(written.projects[0].name).toBe('VisionAI');
  });

  it('does not invent an empty projects array when there genuinely are none', () => {
    const withoutProjects = { ...full, projects: undefined };
    const written = JSON.parse(JSON.stringify(parseResume(withoutProjects)));
    expect('projects' in written).toBe(false);
  });

  it('treats a blank optional field as absent rather than storing ""', () => {
    const written = JSON.parse(
      JSON.stringify(
        parseResume({
          ...full,
          basics: { ...full.basics, phone: '', url: '', summary: '   ' },
          education: [{ ...full.education[0], score: '' }],
        })
      )
    );

    expect('phone' in written.basics).toBe(false);
    expect('url' in written.basics).toBe(false);
    expect('summary' in written.basics).toBe(false);
    expect('score' in written.education[0]).toBe(false);
  });

  it('keeps a field that holds real content', () => {
    const written = JSON.parse(
      JSON.stringify(parseResume({ ...full, basics: { ...full.basics, phone: '555' } }))
    );
    expect(written.basics.phone).toBe('555');
  });

  it('saving twice produces byte-identical output', () => {
    // Instability here is what makes every save rewrite the whole file.
    const once = JSON.stringify(parseResume(full), null, 2);
    const twice = JSON.stringify(parseResume(JSON.parse(once)), null, 2);
    expect(twice).toBe(once);
  });

  it('rejects a payload that is not a resume at all', () => {
    expect(ResumeDataSchema.safeParse({ work: 'nope' }).success).toBe(false);
  });
});
