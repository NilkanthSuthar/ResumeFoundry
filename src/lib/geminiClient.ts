import { GoogleGenerativeAI } from '@google/generative-ai';
import { ResumeData } from '@/types/resume';
import { ResumeValidationError, parseResume } from '@/lib/resumeStore';
import { errorMessage } from '@/lib/apiError';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function parseResumeWithGemini(
  extractedText: string
): Promise<ResumeData> {
  const model = genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
  });

  const prompt = `Parse this resume text into JSON format with these exact sections:

STRUCTURE:
{
  "basics": {
    "name": string (required),
    "email": string (required),
    "phone": string (optional),
    "location": string (optional - city, state/province),
    "summary": string (optional - professional summary/objective),
    "url": string (optional - LinkedIn URL or personal website without https://),
    "profiles": [
      {
        "network": string (e.g., "GitHub", "LinkedIn", "Portfolio"),
        "username": string (username on that platform),
        "url": string (profile URL without https://)
      }
    ]
  },
  "work": [
    {
      "id": string (generate unique ID like "1", "2", "3"),
      "company": string (required),
      "position": string (required - job title),
      "website": string (optional - company website),
      "startDate": string (format: "Month Year" like "Jan 2024"),
      "endDate": string (format: "Month Year" or "Present"),
      "location": string (optional - city, state/country),
      "summary": string (optional - brief role description),
      "highlights": [string] (array of bullet points/achievements)
    }
  ],
  "education": [
    {
      "id": string (generate unique ID like "1", "2", "3"),
      "institution": string (required - university/school name),
      "area": string (required - field of study/major),
      "studyType": string (required - "Bachelor", "Master", "PhD", etc.),
      "startDate": string (format: "Month Year"),
      "endDate": string (format: "Month Year" or "Present"),
      "score": string (optional - GPA, percentage, or grade),
      "courses": [string] (optional - array of relevant coursework)
    }
  ],
  "projects": [
    {
      "name": string (required - project name),
      "description": string (required - what the project does/achieved),
      "url": string (optional - project link/GitHub),
      "keywords": [string] (optional - technologies used)
    }
  ],
  "skills": [
    {
      "name": string (required - skill category like "Languages", "Frameworks"),
      "level": string (optional - "Beginner", "Intermediate", "Expert"),
      "keywords": [string] (required - array of specific skills/technologies)
    }
  ]
}

EXTRACTION RULES:
1. IDs: Generate simple numeric IDs ("1", "2", "3") for work and education entries
2. Dates: Always format as "Month Year" (e.g., "Jan 2024", "Sept 2024", "Present")
3. URLs: Remove "https://" and "http://" prefixes from all URLs
4. Highlights: Extract ALL bullet points under each job as separate array items
5. Skills: Group related technologies under logical category names (Languages, Frameworks, Tools, etc.)
6. Profiles: Extract ALL social profiles (LinkedIn, GitHub, Portfolio, etc.) from contact section. IMPORTANT: Also put the LinkedIn URL in basics.url field
7. Courses: If "Relevant Coursework" section exists, extract as array
8. Projects: Extract project name and full description; include technologies if mentioned
9. Summary: SKIP the professional summary/objective section - do not extract it
10. Location: Extract city and state/country (e.g., "Toronto, ON", "Mumbai, IN")

IMPORTANT:
- Return ONLY valid JSON, no markdown code blocks, no explanations
- If a field is optional and not found, omit it or set to empty string/array as appropriate
- Preserve all technical terms, company names, and achievements exactly as written
- For "Present" or "Current" end dates, use "Present"
- Ensure all arrays are properly formatted even if empty

Resume text:
${extractedText}`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Remove markdown code blocks if present
    const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    // Model output is untrusted input. It was previously written to disk as-is,
    // so a malformed response became a corrupt resume file that every later
    // read had to cope with. Validate before anything else touches it.
    const parsedData = parseResume(JSON.parse(cleanedText));

    const profiles = parsedData.basics.profiles ?? [];

    // Fall back to the LinkedIn profile for the headline URL when none was set.
    const linkedIn = profiles.find((p) => p.network?.toLowerCase() === 'linkedin');
    if (linkedIn?.url && !parsedData.basics.url) {
      parsedData.basics.url = linkedIn.url;
    }

    // The Basics form binds GitHub to profiles[0], so put it there.
    const github = profiles.find((p) => p.network?.toLowerCase() === 'github');
    parsedData.basics.profiles = github
      ? [github, ...profiles.filter((p) => p.network?.toLowerCase() !== 'github')]
      : profiles;

    return parsedData;
  } catch (error: unknown) {
    // Let a schema failure through unchanged so the route can answer 400 with
    // the offending fields, rather than flattening it into a generic 500.
    if (error instanceof ResumeValidationError) throw error;
    console.error('Gemini parsing error:', error);
    throw new Error(`Failed to parse resume: ${errorMessage(error)}`);
  }
}

