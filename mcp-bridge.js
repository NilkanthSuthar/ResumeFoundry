const { spawn } = require('child_process');
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.MCP_BRIDGE_PORT || 3001;
const MCP_SERVER_PATH = process.env.MCP_SERVER_PATH || 'word_mcp_server.py';

app.use(cors());
app.use(express.raw({ type: 'application/octet-stream', limit: '10mb' }));
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'MCP Bridge Server is running' });
});

// Keep a persistent MCP server process
let mcpProcess = null;
let requestId = 0;
let pendingRequests = new Map();
let isInitialized = false;
let initializationPromise = null;

function startMCPServer() {
  return new Promise((resolve, reject) => {
    console.log('[MCP Bridge] Starting MCP server process...');
    
    mcpProcess = spawn('python', [MCP_SERVER_PATH], {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let buffer = '';
    isInitialized = false;

    mcpProcess.stdout.on('data', (data) => {
      buffer += data.toString();
      
      // Process complete JSON-RPC messages
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep incomplete line in buffer

      for (const line of lines) {
        if (!line.trim()) continue;
        
        // Skip non-JSON lines (like startup messages)
        if (!line.trim().startsWith('{')) {
          console.log('[MCP Server]', line);
          continue;
        }

        try {
          const response = JSON.parse(line);
          console.log('[MCP Bridge] Received response:', JSON.stringify(response).substring(0, 200));
          
          if (response.id && pendingRequests.has(response.id)) {
            const { resolve: reqResolve, reject: reqReject, timeout } = pendingRequests.get(response.id);
            clearTimeout(timeout);
            pendingRequests.delete(response.id);
            
            if (response.error) {
              reqReject(new Error(response.error.message || JSON.stringify(response.error)));
            } else {
              reqResolve(response.result);
            }
          }
        } catch (e) {
          console.error('[MCP Bridge] Failed to parse response:', line, e);
        }
      }
    });

    mcpProcess.stderr.on('data', (data) => {
      console.error('[MCP Server stderr]', data.toString());
    });

    mcpProcess.on('close', (code) => {
      console.log(`[MCP Bridge] Server process exited with code ${code}`);
      mcpProcess = null;
      isInitialized = false;
      
      // Reject all pending requests
      for (const [id, { reject: reqReject, timeout }] of pendingRequests.entries()) {
        clearTimeout(timeout);
        reqReject(new Error('MCP server process terminated'));
      }
      pendingRequests.clear();
    });

    mcpProcess.on('error', (error) => {
      console.error('[MCP Bridge] Process error:', error);
      reject(error);
    });

    // Wait a bit for server to start, then initialize
    setTimeout(() => {
      console.log('[MCP Bridge] Initializing MCP server...');
      
      // Send initialize request
      const initRequest = {
        jsonrpc: '2.0',
        id: ++requestId,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: {
            name: 'resume-mcp-bridge',
            version: '1.0.0'
          }
        }
      };

      const initTimeout = setTimeout(() => {
        reject(new Error('MCP initialization timeout'));
      }, 10000);

      pendingRequests.set(initRequest.id, {
        resolve: (result) => {
          clearTimeout(initTimeout);
          isInitialized = true;
          console.log('[MCP Bridge] MCP server initialized successfully');
          
          // Send initialized notification
          const notification = {
            jsonrpc: '2.0',
            method: 'notifications/initialized'
          };
          mcpProcess.stdin.write(JSON.stringify(notification) + '\n');
          
          resolve();
        },
        reject: (error) => {
          clearTimeout(initTimeout);
          reject(error);
        },
        timeout: initTimeout
      });

      mcpProcess.stdin.write(JSON.stringify(initRequest) + '\n');
    }, 1000);
  });
}

async function ensureInitialized() {
  if (isInitialized && mcpProcess && !mcpProcess.killed) {
    return;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = startMCPServer();
  
  try {
    await initializationPromise;
  } finally {
    initializationPromise = null;
  }
}

function sendMCPRequest(method, params) {
  return new Promise(async (resolve, reject) => {
    try {
      await ensureInitialized();
      
      const id = ++requestId;
      const request = {
        jsonrpc: '2.0',
        id,
        method,
        params
      };

      console.log('[MCP Bridge] Sending request:', JSON.stringify(request).substring(0, 200));

      // Set timeout
      const timeout = setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          reject(new Error('MCP request timeout'));
        }
      }, 30000); // 30 second timeout

      pendingRequests.set(id, { resolve, reject, timeout });

      mcpProcess.stdin.write(JSON.stringify(request) + '\n');
    } catch (error) {
      reject(error);
    }
  });
}

// Extract text from DOCX using MCP
app.post('/extract-text', async (req, res) => {
  const fileName = req.headers['x-file-name'] || 'document.docx';
  const tempDir = path.join(__dirname, 'temp');
  const tempFilePath = path.join(tempDir, fileName);

  try {
    // Ensure temp directory exists
    await fs.promises.mkdir(tempDir, { recursive: true });
    
    // Write uploaded file to temp location
    await fs.promises.writeFile(tempFilePath, req.body);
    console.log(`[MCP Bridge] Saved file to: ${tempFilePath}`);

    // Call MCP tool
    const result = await sendMCPRequest('tools/call', {
      name: 'get_document_text',
      arguments: {
        filename: tempFilePath
      }
    });

    console.log('[MCP Bridge] Got result:', JSON.stringify(result).substring(0, 200));

    // Clean up temp file
    await fs.promises.unlink(tempFilePath).catch(e => console.error('Failed to delete temp file:', e));

    // Extract text from result
    let text = '';
    if (Array.isArray(result.content)) {
      text = result.content.map(item => item.text || '').join('\n');
    } else if (result.text) {
      text = result.text;
    } else if (typeof result === 'string') {
      text = result;
    }

    if (!text) {
      throw new Error('No text extracted from document');
    }

    console.log(`[MCP Bridge] Successfully extracted ${text.length} characters`);

    res.json({
      text,
      success: true,
      method: 'MCP Word Document Server'
    });

  } catch (error) {
    console.error('[MCP Bridge] Error:', error);
    
    // Clean up temp file on error
    try {
      await fs.promises.unlink(tempFilePath);
    } catch {}

    res.status(500).json({
      error: error.message,
      details: error.stack
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`[MCP Bridge] Server running on port ${PORT}`);
  console.log(`[MCP Bridge] Using MCP server: ${MCP_SERVER_PATH}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[MCP Bridge] Shutting down...');
  if (mcpProcess) {
    mcpProcess.kill();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n[MCP Bridge] Shutting down...');
  if (mcpProcess) {
    mcpProcess.kill();
  }
  process.exit(0);
});
