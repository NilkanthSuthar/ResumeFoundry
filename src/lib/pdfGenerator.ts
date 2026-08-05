import puppeteer from 'puppeteer';
import { ResumeData } from '@/types/resume';

export async function generatePDF(resumeData: ResumeData, outputPath: string): Promise<void> {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();

    // Generate HTML from ResumePreview component
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @font-face {
      font-family: 'CMU Serif';
      src: url('https://cdn.jsdelivr.net/gh/bitmaks/cm-web-fonts@latest/fonts/cmunrm.woff') format('woff');
      font-weight: normal;
      font-style: normal;
    }
    @font-face {
      font-family: 'CMU Serif';
      src: url('https://cdn.jsdelivr.net/gh/bitmaks/cm-web-fonts@latest/fonts/cmunbx.woff') format('woff');
      font-weight: bold;
      font-style: normal;
    }
    @font-face {
      font-family: 'CMU Serif';
      src: url('https://cdn.jsdelivr.net/gh/bitmaks/cm-web-fonts@latest/fonts/cmunti.woff') format('woff');
      font-weight: normal;
      font-style: italic;
    }
    @font-face {
      font-family: 'CMU Serif';
      src: url('https://cdn.jsdelivr.net/gh/bitmaks/cm-web-fonts@latest/fonts/cmunbi.woff') format('woff');
      font-weight: bold;
      font-style: italic;
    }
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'CMU Serif', 'Times New Roman', serif;
      font-size: 10pt;
      line-height: 1.4;
      color: black;
      background: white;
    }
    
    .resume-container {
      width: 215.9mm;
      min-height: 279.4mm;
      padding: 8.5mm 8mm 5mm 8mm;
      background: white;
    }
    
    header {
      text-align: center;
      margin-bottom: 3mm;
    }
    
    h1 {
      font-size: 12pt;
      font-weight: bold;
      text-transform: uppercase;
      margin-bottom: 1mm;
      letter-spacing: 0.5px;
    }
    
    h2 {
      font-size: 10pt;
      font-weight: bold;
      text-transform: uppercase;
      border-bottom: 1px solid black;
      margin-bottom: 1mm;
      margin-top: 3mm;
    }
    
    section {
      margin-bottom: 3mm;
    }
    
    .header-info {
      font-size: 10pt;
      margin-bottom: 1mm;
    }
    
    a {
      color: black;
      text-decoration: none;
    }
    
    .work-entry, .edu-entry, .project-entry {
      margin-bottom: 3mm;
    }
    
    .work-title, .edu-title {
      display: flex;
      justify-content: space-between;
      font-weight: bold;
    }
    
    .work-company, .edu-details {
      display: flex;
      justify-content: space-between;
      font-style: italic;
    }
    
    ul {
      list-style-type: disc;
      list-style-position: outside;
      margin-left: 5mm;
      text-align: justify;
    }
    
    li {
      padding-left: 1mm;
    }
    
    .skills-row {
      display: flex;
      margin-bottom: 0;
    }
    
    .skill-name {
      font-weight: bold;
      min-width: 140px;
    }
    
    .skill-keywords {
      flex: 1;
    }
  </style>
</head>
<body>
  <div class="resume-container">
    ${generateResumeHTML(resumeData)}
  </div>
</body>
</html>
    `;

    // The CMU Serif faces load from a CDN. If it is unreachable, fall through
    // rather than hanging: the stylesheet names Times New Roman as a fallback,
    // and a PDF in the fallback face beats no PDF at all.
    try {
      await page.setContent(html, { waitUntil: 'networkidle0', timeout: 15000 });
    } catch {
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
    }

    await page.pdf({
      path: outputPath,
      format: 'Letter', // 8.5" x 11" (215.9mm x 279.4mm)
      margin: {
        top: '0mm',
        bottom: '0mm',
        left: '0mm',
        right: '0mm',
      },
      printBackground: true,
      preferCSSPageSize: true, // Use CSS page size
    });
  } finally {
    await browser.close();
  }
}

/**
 * Resume content is user text being spliced into an HTML string. Without
 * escaping, an ampersand in a company name breaks the markup and a stray
 * `<script>` in a bullet point runs inside the rendering browser.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Joins the parts that are actually present, so absent fields leave no trace. */
export function joinPresent(parts: (string | undefined | null)[], separator: string): string {
  return parts
    .map((part) => (part ?? '').trim())
    .filter((part) => part.length > 0)
    .join(separator);
}

/** Strips a leading protocol so links read as `github.com/user`. */
function bareUrl(url: string): string {
  return url.replace(/^https?:\/\//, '');
}

function link(url: string | undefined): string | undefined {
  if (!url || !url.trim()) return undefined;
  const bare = bareUrl(url.trim());
  return `<a href="https://${escapeHtml(bare)}">${escapeHtml(bare)}</a>`;
}

export function generateResumeHTML(data: ResumeData): string {
  const { basics, work, education, skills, projects } = data;

  // Every field below is optional in practice. The previous version
  // interpolated them unconditionally, printing the literal text "undefined"
  // into the PDF whenever a phone number or location was missing.
  const contactLine = joinPresent([basics.phone, basics.location], ' | ');
  const emailLink = basics.email
    ? `<a href="mailto:${escapeHtml(basics.email)}">${escapeHtml(basics.email)}</a>`
    : undefined;
  const linkLine = joinPresent(
    [emailLink, link(basics.url), ...(basics.profiles ?? []).map((p) => link(p.url))],
    ' | '
  );

  let html = `
    <header>
      <h1>${escapeHtml(basics.name)}</h1>
      ${contactLine ? `<div class="header-info">${escapeHtml(contactLine)}</div>` : ''}
      ${linkLine ? `<div class="header-info">${linkLine}</div>` : ''}
    </header>
  `;

  // Education
  if (education.length > 0) {
    html += `<section><h2>Education</h2>`;
    education.forEach(edu => {
      const heading = joinPresent(
        [joinPresent([edu.studyType, edu.area], ' - '), edu.institution],
        ', '
      );
      html += `
        <div class="edu-entry">
          <div class="edu-title">
            <span>${escapeHtml(heading)}</span>
            <span>${escapeHtml(joinPresent([edu.startDate, edu.endDate], ' – '))}</span>
          </div>
          ${edu.courses && edu.courses.length > 0 ? `
            <div>
              <span style="font-weight: bold; font-style: italic;">Relevant Coursework: </span>
              <span>${escapeHtml(edu.courses.join(', '))}</span>
            </div>
          ` : ''}
        </div>
      `;
    });
    html += `</section>`;
  }

  // Experience
  if (work.length > 0) {
    html += `<section><h2>Experience</h2>`;
    work.forEach(job => {
      const bullets = (job.highlights ?? []).filter((h) => h && h.trim());
      html += `
        <div class="work-entry">
          <div class="work-title">
            <span>${escapeHtml(job.position)}</span>
            <span>${escapeHtml(joinPresent([job.startDate, job.endDate], ' – '))}</span>
          </div>
          <div class="work-company">
            <span>${escapeHtml(job.company)}</span>
            <span>${escapeHtml(job.location)}</span>
          </div>
          ${bullets.length > 0 ? `
            <ul>
              ${bullets.map(h => `<li>${escapeHtml(h)}</li>`).join('')}
            </ul>
          ` : ''}
        </div>
      `;
    });
    html += `</section>`;
  }

  // Projects
  if (projects && projects.length > 0) {
    html += `<section><h2>Projects</h2>`;
    projects.forEach(project => {
      html += `
        <div class="project-entry">
          <div style="font-weight: bold; margin-bottom: 0;">${escapeHtml(project.name)}</div>
          <p style="text-align: justify;">${escapeHtml(project.description)}</p>
        </div>
      `;
    });
    html += `</section>`;
  }

  // Skills
  if (skills.length > 0) {
    html += `<section><h2>Skills</h2>`;
    skills.forEach(skill => {
      html += `
        <div class="skills-row">
          <span class="skill-name">${escapeHtml(skill.name)}:</span>
          <span class="skill-keywords">${escapeHtml((skill.keywords ?? []).join(', '))}</span>
        </div>
      `;
    });
    html += `</section>`;
  }

  return html;
}

