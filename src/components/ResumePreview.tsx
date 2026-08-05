import { ResumeData } from '@/types/resume';
import { forwardRef } from 'react';

interface ResumePreviewProps {
  data: ResumeData;
}

/**
 * Blank entries are not content.
 *
 * The PDF generator already skips them, but the preview rendered an empty
 * bullet for every blank highlight — so a resume with unfilled slots looked
 * different on screen than in the exported file, and the page-overflow warning
 * measured space the PDF would never use. Both sides now agree.
 */
const present = (values: string[] | undefined): string[] =>
  (values ?? []).filter((value) => value && value.trim());

const ResumePreview = forwardRef<HTMLDivElement, ResumePreviewProps>(({ data }, ref) => {
  const { basics, work, education, skills, projects } = data;

  // Margins based on DOCX: Top ~8.5mm, Bottom ~5mm, Left/Right ~8mm
  // Font size 10pt as per XML
  return (
    <div ref={ref} className="bg-white shadow-lg text-black font-resume text-[10pt] leading-snug" style={{ width: '215.9mm', minHeight: '279.4mm', padding: '8.5mm 8mm 5mm 8mm' }}>
      {/* Header */}
      <header className="text-center mb-3">
        <h1 className="text-[12pt] font-bold uppercase mb-1 tracking-wider">{basics.name}</h1>
        <div className="text-[10pt] mb-1">
          {basics.phone} | {basics.location}
        </div>
        <div className="text-[10pt] text-black underline-offset-2">
          <a href={`mailto:${basics.email}`} className="mx-1">{basics.email}</a>
          {basics.url && (
            <>
              {' | '}
              <a href={`https://${basics.url}`} target="_blank" rel="noreferrer" className="mx-1">{basics.url?.replace('https://', '')}</a>
            </>
          )}
          {basics.profiles?.filter(p => p.network?.toLowerCase() !== 'linkedin').map((profile, index) => (
            <span key={index}>
              {' | '}
              <a href={`https://${profile.url}`} target="_blank" rel="noreferrer" className="mx-1">{profile.url.replace('https://', '')}</a>
            </span>
          ))}
        </div>
      </header>

      {/* Education */}
      {education.length > 0 && (
        <section className="mb-3">
          <h2 className="text-[10pt] font-bold uppercase border-b border-black mb-1">Education</h2>
          <div className="space-y-1">
            {education.map((edu) => (
              <div key={edu.id}>
                <div className="flex justify-between font-bold">
                  <span>{edu.studyType} - {edu.area}, {edu.institution}</span>
                  <span>{edu.startDate} – {edu.endDate}</span>
                </div>
                {present(edu.courses).length > 0 && (
                  <div className="mt-0">
                    <span>Relevant Coursework: </span>
                    <span>{present(edu.courses).join(', ')}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Experience */}
      {work.length > 0 && (
        <section className="mb-3">
          <h2 className="text-[10pt] font-bold uppercase border-b border-black mb-1">Experience</h2>
          <div className="space-y-3">
            {work.map((job) => (
              <div key={job.id}>
                <div className="flex justify-between">
                  <span className="font-bold">{job.position}</span>
                  <span className="font-bold">{job.startDate} – {job.endDate}</span>
                </div>
                <div className="flex justify-between mb-0 italic">
                  <span>{job.company}</span>
                  <span>{job.location}</span>
                </div>
                {present(job.highlights).length > 0 && (
                  <ul className="list-disc list-outside ml-5 space-y-0 text-justify">
                    {present(job.highlights).map((highlight, i) => (
                      <li key={i} className="pl-1">{highlight}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

       {/* Projects */}
       {projects && projects.length > 0 && (
        <section className="mb-3">
          <h2 className="text-[10pt] font-bold uppercase border-b border-black mb-1">Projects</h2>
          <div className="space-y-2">
            {projects.map((project, index) => (
              <div key={index}>
                <div className="font-bold mb-0">{project.name}</div>
                <p className="text-justify">
                   {project.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Skills */}
      {skills.length > 0 && (
        <section>
          <h2 className="text-[10pt] font-bold uppercase border-b border-black mb-1">Skills</h2>
          <div className="space-y-0">
            {skills.map((skill, i) => (
              <div key={i} className="flex">
                <span className="font-bold min-w-[140px]">{skill.name}:</span>
                <span className="flex-1">{present(skill.keywords).join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
});

ResumePreview.displayName = 'ResumePreview';

export default ResumePreview;
