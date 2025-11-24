/**
 * MCP Word Document Text Extractor
 * 
 * This module provides a bridge between the Next.js app and MCP Word Document Server.
 * 
 * IMPORTANT: MCP tools are only available in the Cursor AI environment.
 * This file contains the interface for MCP integration.
 * 
 * To use MCP extraction:
 * 1. The file must be accessible to the MCP server
 * 2. Call the MCP tool through Cursor AI
 * 3. Or use the API endpoint which will attempt MCP and fallback to mammoth.js
 */

export interface MCPExtractionRequest {
  filename: string;
}

export interface MCPExtractionResult {
  text: string;
  success: boolean;
  method: 'mcp' | 'fallback';
}

/**
 * This function would ideally call the MCP server directly,
 * but since MCP tools are only available in Cursor AI environment,
 * we need to use a different approach.
 * 
 * The actual MCP call would look like:
 * 
 * const result = await mcp_word_document_server_get_document_text({
 *   filename: request.filename
 * });
 * 
 * return {
 *   text: result.text,
 *   success: true,
 *   method: 'mcp'
 * };
 */
export async function extractTextWithMCP(request: MCPExtractionRequest): Promise<MCPExtractionResult> {
  throw new Error('MCP extraction must be called from Cursor AI environment');
}

/**
 * Available MCP Word Document Server Tools:
 * 
 * 1. mcp_word-document-server_get_document_text
 *    - Extracts all text from a Word document
 *    - Parameters: { filename: string }
 *    - Returns: { text: string }
 * 
 * 2. mcp_word-document-server_get_document_info
 *    - Gets metadata about the document
 *    - Parameters: { filename: string }
 *    - Returns: document info
 * 
 * 3. mcp_word-document-server_get_document_outline
 *    - Gets the structure/outline of the document
 *    - Parameters: { filename: string }
 *    - Returns: outline structure
 */

