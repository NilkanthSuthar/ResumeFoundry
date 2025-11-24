# ResumeFoundry

An intelligent resume management system that combines version control, AI-powered document parsing, and automated PDF generation. Built as a personal project to explore modern web technologies and AI integration.

## Overview

ResumeFoundry addresses the challenge of managing multiple resume versions for different job applications. By integrating Git-based version control with AI-powered document processing, it provides a seamless workflow for maintaining, editing, and tracking resume changes over time.

## ⚠️ License & Usage

Copyright (c) 2025 Nilkanth Suthar. All Rights Reserved.

- ✅ **Personal use allowed** (non-commercial only)
- ❌ **NO commercial use**
- ❌ **NO modifications or derivative works**
- ❌ **NO redistribution**

See [LICENSE](LICENSE) for full terms. For inquiries, contact: nilkanthsuthar@protonmail.com

## Key Features

### 🔄 Git-Based Version Control
Integrates with private GitHub repositories to track every change made to resumes. Each save creates a commit with a detailed history, enabling easy rollback to previous versions and maintaining a complete audit trail of modifications.

### 🤖 AI-Powered Document Processing
Leverages Google's Gemini 2.5 Flash model to intelligently parse DOCX files into structured JSON. The system extracts contact information, work experience, education, skills, and projects while preserving formatting context for accurate PDF generation.

### 📝 Intelligent DOCX Import
Utilizes the Model Context Protocol (MCP) Word Document Server for robust text extraction from Word documents. The integration provides access to 50+ document manipulation tools, ensuring reliable parsing of complex resume formats.

### 🎨 Real-Time Editor with Live Preview
Features a split-screen interface with instant visual feedback. The editor supports rich text formatting, markdown-style syntax, and maintains precise typography matching (CMU Serif font family) for professional output.

### 📊 Automated PDF Generation
Implements server-side rendering with Puppeteer to generate high-fidelity PDFs. The system automatically commits both JSON data and rendered PDFs to version control, maintaining synchronization across formats.

### 🏷️ Multi-Resume Management
Supports categorization and filtering of multiple resume variants tailored for different roles (e.g., ML Engineer, Full-Stack Developer). Includes bulk operations, search functionality, and quick duplication for rapid customization.

### 📈 Visual Diff Viewer
Provides side-by-side comparison of resume versions with syntax highlighting for changes. Enables quick identification of modifications between commits and informed decision-making when reverting changes.

## Technical Architecture

### Frontend Stack
- **Framework**: Next.js 16 with App Router and Turbopack for optimized development
- **Language**: TypeScript for type-safe development
- **Styling**: Tailwind CSS with custom design system
- **State Management**: React Hook Form for complex form handling
- **UI Components**: Custom component library with accessibility considerations

### Backend & Integration
- **Git Operations**: simple-git library for programmatic repository management
- **AI Model**: Google Gemini 2.5 Flash for natural language processing and structured data extraction
- **Document Processing**: Model Context Protocol (MCP) Word Document Server (Python-based)
- **PDF Rendering**: Puppeteer for headless browser-based PDF generation
- **IPC**: Custom JSON-RPC bridge for Next.js ↔ Python MCP communication

### Key Technical Decisions
- **Turbopack**: Chosen for significantly faster hot module replacement during development
- **MCP Integration**: Enables extensible document processing with 50+ Word manipulation tools
- **Server-Side PDF Generation**: Ensures consistent rendering across environments
- **Git-First Architecture**: Treats version control as a first-class feature rather than an afterthought

## Getting Started

### Prerequisites

- **Node.js 18+** and npm
- **Python 3.12+** (required for MCP Word Document Server)
- Git installed and configured
- Private GitHub repository for resume storage
- GitHub Personal Access Token with `repo` scope
- Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))
- MCP Word Document Server installed

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-app-repo-url>
   cd resume-ui
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env.local` file in the root directory:
   ```env
   WORKSPACE_PATH=./workspace/resumes
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash-exp
   MCP_PROXY_URL=http://localhost:3001
   MCP_SERVER_PATH=/path/to/your/word_mcp_server.py
   ```
   
   **Note**: Set `MCP_SERVER_PATH` to the absolute path of your MCP Word Document Server Python file.

5. **Run the development server**
   ```bash
   npm run dev
   ```
   
   This will automatically start:
   - MCP Bridge Server (port 3001)
   - Next.js App (port 3000)

6. **Open the application**
   
   Navigate to http://localhost:3000
   
   Check health status at: http://localhost:3000/health

## Usage

### First-Time Setup

1. **Connect to Git Repository**
   - On first launch, you'll see the Git connection form
   - Enter your private resume repository URL (e.g., `https://github.com/username/resume-repo.git`)
   - Enter the branch name (usually `main`)
   - Enter your GitHub Personal Access Token
   - Click "Connect Repository"

2. **Create Your First Resume**
   - Click "Create New" to start from scratch, or
   - Click "Import DOCX" to import an existing resume

### Managing Resumes

**Home Screen**
- View all your resumes in a grid layout
- Filter by category using the category buttons
- Click any resume card to open the editor

**Editor**
- Edit resume content in the left panel
- See real-time preview in the right panel
- Click "Save & Commit" to save changes to Git
- Click "Export PDF" to generate and commit PDF
- Click "History" to view version history

**Version History**
- View all commits for the current resume
- See commit messages, dates, and authors
- Click "View Changes" to see diff between versions
- Click "Restore" to revert to a previous version
- Click the PDF icon to download PDF from that version

### Importing DOCX Resumes

1. Click "Import DOCX" on the home screen
2. Select your DOCX file using the file picker
3. Click "Extract Text" - the MCP Word Document Server processes the document
4. Review and optionally edit the extracted text
5. Enter a name and select a category
6. Click "Import & Parse" - Gemini 2.5 Flash converts the text to structured JSON
7. The system automatically saves the resume and redirects to the editor

**Technical Note:** The MCP Bridge server must be running for DOCX import functionality.

### Exporting PDFs

1. Open a resume in the editor
2. Make any desired changes
3. Click "Export PDF"
4. The PDF will be generated with exact formatting
5. Both JSON and PDF are committed to Git automatically

## Project Structure

```
resume-ui/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── git/
│   │   │   │   ├── connect/route.ts      # Connect to Git repo
│   │   │   │   └── status/route.ts       # Check connection status
│   │   │   ├── resumes/
│   │   │   │   ├── list/route.ts         # List all resumes
│   │   │   │   ├── create/route.ts       # Create new resume
│   │   │   │   ├── duplicate/route.ts    # Duplicate resume
│   │   │   │   └── [id]/
│   │   │   │       ├── route.ts          # CRUD operations
│   │   │   │       └── commit/route.ts   # Commit changes
│   │   │   ├── history/[id]/
│   │   │   │   ├── route.ts              # Get commit history
│   │   │   │   ├── diff/route.ts         # Get diff between commits
│   │   │   │   ├── restore/route.ts      # Restore from commit
│   │   │   │   └── pdf/route.ts          # Get PDF from commit
│   │   │   ├── import/route.ts           # Import DOCX
│   │   │   └── export/pdf/route.ts       # Generate PDF
│   │   ├── editor/[resumeId]/page.tsx    # Resume editor
│   │   ├── page.tsx                      # Home screen
│   │   ├── layout.tsx                    # Root layout
│   │   └── globals.css                   # Global styles
│   ├── components/
│   │   ├── GitConnectionForm.tsx         # Git connection UI
│   │   ├── ResumeCard.tsx                # Resume card component
│   │   ├── ResumeList.tsx                # Resume list with filters
│   │   ├── ResumeForm.tsx                # Resume editor form
│   │   ├── ResumePreview.tsx             # Resume preview
│   │   ├── ImportModal.tsx               # DOCX import modal
│   │   └── VersionHistory.tsx            # Version history viewer
│   ├── lib/
│   │   ├── gitConfig.ts                  # Git config storage
│   │   ├── geminiClient.ts               # Gemini AI client
│   │   ├── docxParser.ts                 # DOCX parsing utilities
│   │   └── pdfGenerator.ts               # PDF generation
│   └── types/
│       └── resume.ts                     # TypeScript interfaces
├── workspace/                            # Git workspace (gitignored)
│   └── resumes/                          # Cloned resume repo
│       ├── resumes/                      # JSON resume files
│       │   ├── .metadata.json            # Resume metadata
│       │   └── *.json                    # Individual resumes
│       └── pdfs/                         # Generated PDFs
│           └── *.pdf                     # Resume PDFs
├── .env.local                            # Environment variables (gitignored)
├── package.json                          # Dependencies
└── README.md                             # This file
```

## Resume Data Structure

Resumes are stored in JSON format following this schema:

```typescript
{
  basics: {
    name: string;
    email: string;
    phone?: string;
    url?: string;
    summary: string;
    location?: string;
    profiles?: Array<{
      network: string;
      username: string;
      url: string;
    }>;
  };
  work: Array<{
    id: string;
    company: string;
    position: string;
    website?: string;
    startDate: string;
    endDate?: string;
    summary: string;
    highlights: string[];
    location?: string;
  }>;
  education: Array<{
    id: string;
    institution: string;
    area: string;
    studyType: string;
    startDate: string;
    endDate?: string;
    score?: string;
    courses?: string[];
  }>;
  skills: Array<{
    name: string;
    level?: string;
    keywords: string[];
  }>;
  projects?: Array<{
    name: string;
    description: string;
  }>;
}
```

## Git Repository Structure

Your separate resume repository should have this structure:

```
resume-repo/
├── .git/
├── resumes/
│   ├── .metadata.json
│   ├── frontend-resume.json
│   ├── backend-resume.json
│   └── ml-engineer-resume.json
└── pdfs/
    ├── frontend-resume.pdf
    ├── backend-resume.pdf
    └── ml-engineer-resume.pdf
```

## Security Notes

- **Never commit `.env.local`** - It contains sensitive API keys
- **Never commit `workspace/`** - It contains your private resume data
- **Use a separate private repository** for resume storage
- **Use GitHub Personal Access Tokens** with minimal required permissions
- **Credentials are stored in browser localStorage** with basic encoding (not encryption)

## Troubleshooting

### Git Connection Issues

**Problem**: "Failed to clone repository"
- Ensure your GitHub Personal Access Token has `repo` scope
- Verify the repository URL is correct
- Check that the branch exists

**Problem**: "Push failed"
- Ensure you have push permissions to the repository
- Check your internet connection
- Verify the token hasn't expired

### PDF Generation Issues

**Problem**: "PDF generation failed"
- Ensure Puppeteer is installed correctly
- On Windows, you may need to install additional dependencies
- Check that the resume data is valid

### Import Issues

**Problem**: "Failed to extract text"
- Ensure MCP Word Document Server is running
- Verify the DOCX file path is correct and accessible
- Check that the file is a valid DOCX format

**Problem**: "Gemini parsing failed"
- Verify your Gemini API key is correct
- Check that you haven't exceeded the free tier limits
- Ensure the extracted text is not empty

## Development

### Building for Production

```bash
npm run build
npm start
```

### Running Tests

```bash
npm test
```

### Linting

```bash
npm run lint
```

## Technical Challenges & Solutions

### Challenge 1: DOCX Parsing Reliability
**Problem**: Standard DOCX parsers often lose formatting context and struggle with complex layouts.

**Solution**: Integrated MCP Word Document Server via a custom JSON-RPC bridge, providing access to Python's robust `python-docx` library while maintaining the Next.js architecture.

### Challenge 2: AI Prompt Engineering
**Problem**: Extracting structured data from unstructured resume text with varying formats.

**Solution**: Developed a comprehensive prompt for Gemini 2.5 Flash with explicit JSON schema definitions, example mappings, and post-processing validation to ensure consistent output.

### Challenge 3: PDF Fidelity
**Problem**: Maintaining exact typography and layout when generating PDFs from web content.

**Solution**: Implemented server-side rendering with Puppeteer, custom font loading (CMU Serif), and precise CSS styling to match original DOCX formatting.

### Challenge 4: Version Control Integration
**Problem**: Managing Git operations programmatically while handling authentication and conflicts.

**Solution**: Built a robust Git abstraction layer using `simple-git` with credential management, automatic conflict detection, and graceful error handling.

## Future Explorations

- Multi-language support for international resumes
- LaTeX export for academic CVs
- ATS (Applicant Tracking System) optimization suggestions using AI
- Collaborative editing with conflict resolution
- Resume analytics and A/B testing insights
- Custom theming and template system

## Acknowledgments

This project was built to explore the intersection of modern web development, AI integration, and practical tooling. Special thanks to:

- The Computer Modern Unicode project for the CMU Serif typeface
- Google for the Gemini API and comprehensive documentation
- The Model Context Protocol community for extensible tool integration
- The Next.js team for an exceptional developer experience

---

**Built by Nilkanth Suthar** | [nilkanthsuthar@protonmail.com](mailto:nilkanthsuthar@protonmail.com)
