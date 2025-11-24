// Wrapper for MCP Word Document Server operations

export interface DocxContent {
  text: string;
  outline: any;
  paragraphs: string[];
}

export async function extractDocxContent(filename: string): Promise<DocxContent> {
  // This function will be called from the API route which has access to MCP tools
  // The actual MCP calls will be made in the API route
  throw new Error('This function should be called from API route with MCP access');
}

export function formatDocxTextForParsing(text: string): string {
  // Clean up extracted text for better parsing
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

