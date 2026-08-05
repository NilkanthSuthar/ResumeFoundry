import { describe, expect, it } from 'vitest';
import { escapeHtml, joinPresent, generateResumeHTML } from '@/lib/pdfGenerator';
import { ResumeData } from '@/types/resume';

const base: ResumeData = {
  basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
  work: [],
  education: [],
  skills: [],
};

describe('escapeHtml', () => {
  it('escapes the characters that break markup', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;'
    );
    expect(escapeHtml('Tom & Jerry')).toBe('Tom &amp; Jerry');
    expect(escapeHtml(`"quoted" and 'single'`)).toBe('&quot;quoted&quot; and &#39;single&#39;');
  });

  it('renders null and undefined as empty, never as the word "undefined"', () => {
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(null)).toBe('');
  });
});

describe('joinPresent', () => {
  it('joins only the parts that have content', () => {
    expect(joinPresent(['Toronto', undefined, 'ON'], ' | ')).toBe('Toronto | ON');
    expect(joinPresent([undefined, null, ''], ' | ')).toBe('');
    expect(joinPresent(['  spaced  ', 'x'], '-')).toBe('spaced-x');
  });
});

describe('generateResumeHTML', () => {
  it('never emits the literal string "undefined"', () => {
    // basics.phone and basics.location are both absent here. The previous
    // implementation interpolated them unconditionally and printed
    // "undefined | undefined" into the PDF.
    const html = generateResumeHTML(base);
    expect(html).not.toContain('undefined');
  });

  it('omits the contact line entirely when phone and location are missing', () => {
    const html = generateResumeHTML(base);
    expect(html).toContain('Ada Lovelace');
    expect(html.match(/header-info/g) ?? []).toHaveLength(1); // just the email line
  });

  it('escapes an ampersand in a company name', () => {
    const html = generateResumeHTML({
      ...base,
      work: [
        {
          id: '1',
          company: 'Marks & Spencer',
          position: 'Engineer',
          startDate: 'Jan 2020',
          summary: '',
          highlights: [],
        },
      ],
    });
    expect(html).toContain('Marks &amp; Spencer');
    expect(html).not.toContain('Marks & Spencer');
  });

  it('escapes markup inside a highlight rather than emitting it', () => {
    const html = generateResumeHTML({
      ...base,
      work: [
        {
          id: '1',
          company: 'C',
          position: 'P',
          startDate: 'Jan 2020',
          summary: '',
          highlights: ['<img src=x onerror=alert(1)>'],
        },
      ],
    });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('escapes a project description', () => {
    const html = generateResumeHTML({
      ...base,
      projects: [{ name: 'A & B', description: '<b>bold</b>' }],
    });
    expect(html).toContain('A &amp; B');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
  });

  it('drops the trailing separator when a role has no end date', () => {
    const html = generateResumeHTML({
      ...base,
      work: [
        {
          id: '1',
          company: 'C',
          position: 'P',
          startDate: 'Jan 2020',
          summary: '',
          highlights: [],
        },
      ],
    });
    expect(html).toContain('Jan 2020');
    expect(html).not.toContain('Jan 2020 –');
  });

  it('omits the bullet list when every highlight is blank', () => {
    const html = generateResumeHTML({
      ...base,
      work: [
        {
          id: '1',
          company: 'C',
          position: 'P',
          startDate: 'Jan 2020',
          summary: '',
          highlights: ['', '   '],
        },
      ],
    });
    expect(html).not.toContain('<ul>');
  });

  it('strips the protocol from profile links', () => {
    const html = generateResumeHTML({
      ...base,
      basics: {
        ...base.basics,
        profiles: [{ network: 'GitHub', username: 'ada', url: 'https://github.com/ada' }],
      },
    });
    expect(html).toContain('>github.com/ada<');
    expect(html).toContain('href="https://github.com/ada"');
  });

  it('renders education and skills sections when present', () => {
    const html = generateResumeHTML({
      ...base,
      education: [
        {
          id: '1',
          institution: 'Cambridge',
          area: 'Mathematics',
          studyType: 'BSc',
          startDate: 'Sep 1840',
          courses: ['Analysis', 'Algebra'],
        },
      ],
      skills: [{ name: 'Languages', keywords: ['Ada', 'TypeScript'] }],
    });
    expect(html).toContain('Cambridge');
    expect(html).toContain('Analysis, Algebra');
    expect(html).toContain('Ada, TypeScript');
  });
});
