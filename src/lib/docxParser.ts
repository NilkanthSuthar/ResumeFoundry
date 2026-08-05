/**
 * Cleans raw text pulled out of a DOCX so the parsing prompt sees consistent
 * whitespace regardless of which extractor produced it.
 */
export function formatDocxTextForParsing(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
