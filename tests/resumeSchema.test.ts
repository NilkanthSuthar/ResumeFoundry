import { describe, expect, it } from 'vitest';
import { ResumeDataSchema, describeIssues } from '@/lib/resumeSchema';

const valid = {
  basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
  work: [
    {
      id: '1',
      company: 'Analytical Engines',
      position: 'Mathematician',
      startDate: 'Jan 1843',
      summary: '',
      highlights: ['Wrote the first algorithm'],
    },
  ],
  education: [],
  skills: [],
};

describe('ResumeDataSchema', () => {
  it('accepts a minimal resume', () => {
    const result = ResumeDataSchema.safeParse({
      basics: { name: 'A', email: 'a@b.c' },
    });
    expect(result.success).toBe(true);
  });

  it('fills defaults for omitted collections', () => {
    const parsed = ResumeDataSchema.parse({ basics: { name: 'A', email: 'a@b.c' } });
    expect(parsed.work).toEqual([]);
    expect(parsed.education).toEqual([]);
    expect(parsed.skills).toEqual([]);
  });

  it('accepts a fully populated resume', () => {
    expect(ResumeDataSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects a resume with no basics', () => {
    expect(ResumeDataSchema.safeParse({ work: [] }).success).toBe(false);
  });

  it('rejects work as an object rather than an array', () => {
    const result = ResumeDataSchema.safeParse({ ...valid, work: { company: 'X' } });
    expect(result.success).toBe(false);
  });

  it('rejects a work entry missing its company', () => {
    const result = ResumeDataSchema.safeParse({
      ...valid,
      work: [{ id: '1', position: 'Dev', startDate: 'Jan 2020' }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(describeIssues(result.error).join(' ')).toContain('work.0.company');
    }
  });

  it('rejects highlights containing non-strings', () => {
    const result = ResumeDataSchema.safeParse({
      ...valid,
      work: [{ ...valid.work[0], highlights: ['fine', 42] }],
    });
    expect(result.success).toBe(false);
  });

  it('defaults missing highlights to an empty array rather than failing', () => {
    const parsed = ResumeDataSchema.parse({
      ...valid,
      work: [{ id: '1', company: 'C', position: 'P', startDate: 'Jan 2020' }],
    });
    expect(parsed.work[0].highlights).toEqual([]);
  });

  it('leaves absent optional scalars absent instead of writing empty strings', () => {
    // Materializing these as "" adds a key to every entry on the next save,
    // which turns a one-line resume edit into a whole-file diff.
    const parsed = ResumeDataSchema.parse({
      ...valid,
      work: [{ id: '1', company: 'C', position: 'P', startDate: 'Jan 2020' }],
      education: [
        {
          id: '1',
          institution: 'I',
          area: 'A',
          studyType: 'BSc',
          startDate: 'Sep 2020',
        },
      ],
    });

    expect('summary' in parsed.work[0]).toBe(false);
    expect('score' in parsed.education[0]).toBe(false);
  });

  it('drops unknown top-level keys instead of storing them', () => {
    const parsed = ResumeDataSchema.parse({ ...valid, somethingElse: 'ignore me' });
    expect('somethingElse' in parsed).toBe(false);
  });

  it('describeIssues reports a readable field path', () => {
    const result = ResumeDataSchema.safeParse({ basics: { name: 'A' } });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(describeIssues(result.error)[0]).toMatch(/^basics\.email:/);
    }
  });
});
