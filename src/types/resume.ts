export interface ResumeProfile {
  name: string;
  email: string;
  phone?: string;
  url?: string;
  summary?: string;
  location?: string;
  profiles?: {
    network: string;
    username: string;
    url: string;
  }[];
}

export interface ResumeWork {
  id: string;
  company: string;
  position: string;
  website?: string;
  startDate: string;
  endDate?: string;
  location?: string;
  /** Optional: neither the preview nor the PDF renders it, and most resumes omit it. */
  summary?: string;
  highlights: string[];
}

export interface ResumeEducation {
  id: string;
  institution: string;
  area: string;
  studyType: string;
  startDate: string;
  endDate?: string;
  score?: string;
  courses?: string[];
}

export interface ResumeProject {
    name: string;
    description: string;
    url?: string;
    keywords?: string[];
}

export interface ResumeSkill {
  name: string;
  level?: string;
  keywords: string[];
}

export interface ResumeData {
  basics: ResumeProfile;
  work: ResumeWork[];
  education: ResumeEducation[];
  skills: ResumeSkill[];
  projects?: ResumeProject[];
}
