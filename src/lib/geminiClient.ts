import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function parseResumeWithGemini(extractedText: string) {
  const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp' });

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
    
    const parsedData = JSON.parse(cleanedText);
    
    // Post-processing: Ensure LinkedIn and GitHub are properly placed
    if (parsedData.basics && parsedData.basics.profiles && Array.isArray(parsedData.basics.profiles)) {
      // Find LinkedIn profile
      const linkedInProfile = parsedData.basics.profiles.find(
        (p: any) => p.network?.toLowerCase() === 'linkedin'
      );
      
      // If LinkedIn found and basics.url is empty, use LinkedIn URL
      if (linkedInProfile && linkedInProfile.url && !parsedData.basics.url) {
        parsedData.basics.url = linkedInProfile.url;
      }
      
      // Ensure GitHub is first in profiles array (for form mapping)
      const githubProfile = parsedData.basics.profiles.find(
        (p: any) => p.network?.toLowerCase() === 'github'
      );
      
      if (githubProfile) {
        // Remove GitHub from current position
        parsedData.basics.profiles = parsedData.basics.profiles.filter(
          (p: any) => p.network?.toLowerCase() !== 'github'
        );
        // Add GitHub as first item
        parsedData.basics.profiles.unshift(githubProfile);
      }
    } else if (parsedData.basics) {
      // Initialize profiles array if it doesn't exist
      parsedData.basics.profiles = [];
    }
    
    return parsedData;
  } catch (error: any) {
    console.error('Gemini parsing error:', error);
    throw new Error(`Failed to parse resume: ${error.message}`);
  }
}

