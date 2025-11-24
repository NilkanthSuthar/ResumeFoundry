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

    await page.setContent(html, { waitUntil: 'networkidle0' });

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

function generateResumeHTML(data: ResumeData): string {
  const { basics, work, education, skills, projects } = data;

  let html = `
    <header>
      <h1>${basics.name}</h1>
      <div class="header-info">
        ${basics.phone} | ${basics.location}
      </div>
      <div class="header-info">
        <a href="mailto:${basics.email}">${basics.email}</a> |
        <a href="https://${basics.url}">${basics.url?.replace('https://', '')}</a>
        ${basics.profiles?.map(p => ` | <a href="https://${p.url}">${p.url.replace('https://', '')}</a>`).join('')}
      </div>
    </header>
  `;

  // Education
  if (education.length > 0) {
    html += `<section><h2>Education</h2>`;
    education.forEach(edu => {
      html += `
        <div class="edu-entry">
          <div class="edu-title">
            <span>${edu.studyType} - ${edu.area}, ${edu.institution}</span>
            <span>${edu.startDate} – ${edu.endDate}</span>
          </div>
          ${edu.courses && edu.courses.length > 0 ? `
            <div>
              <span style="font-weight: bold; font-style: italic;">Relevant Coursework: </span>
              <span>${edu.courses.join(', ')}</span>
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
      html += `
        <div class="work-entry">
          <div class="work-title">
            <span>${job.position}</span>
            <span>${job.startDate} – ${job.endDate}</span>
          </div>
          <div class="work-company">
            <span>${job.company}</span>
            <span>${job.location}</span>
          </div>
          ${job.highlights && job.highlights.length > 0 ? `
            <ul>
              ${job.highlights.map(h => `<li>${h}</li>`).join('')}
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
          <div style="font-weight: bold; margin-bottom: 0;">${project.name}</div>
          <p style="text-align: justify;">${project.description}</p>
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
          <span class="skill-name">${skill.name}:</span>
          <span class="skill-keywords">${skill.keywords.join(', ')}</span>
        </div>
      `;
    });
    html += `</section>`;
  }

  return html;
}

