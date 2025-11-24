import { NextResponse } from 'next/server';

const MCP_PROXY_URL = process.env.MCP_PROXY_URL || 'http://localhost:3001';

export async function POST(request: Request) {
  try {
    // Get file from FormData
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    console.log(`Extracting text from ${file.name} using MCP Word Document Server...`);
    
    // Convert file to buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Send to MCP Bridge
    const mcpResponse = await fetch(`${MCP_PROXY_URL}/extract-text`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': file.name,
      },
      body: buffer,
    });

    if (!mcpResponse.ok) {
      const errorData = await mcpResponse.json().catch(() => ({ error: 'Unknown error' }));
      console.error('MCP extraction failed:', errorData);
      return NextResponse.json({ 
        error: 'MCP extraction failed', 
        details: errorData.error || errorData 
      }, { status: 500 });
    }

    const mcpData = await mcpResponse.json();
    const extractedText = mcpData.text;

    if (!extractedText || extractedText.trim().length === 0) {
      return NextResponse.json({ 
        error: 'No text found in document' 
      }, { status: 400 });
    }

    console.log(`Successfully extracted ${extractedText.length} characters using MCP`);

    return NextResponse.json({
      text: extractedText,
      success: true,
      method: 'MCP Word Document Server'
    });

  } catch (error: any) {
    console.error('Text extraction error:', error);
    return NextResponse.json({ 
      error: `Failed to extract text: ${error.message}` 
    }, { status: 500 });
  }
}
