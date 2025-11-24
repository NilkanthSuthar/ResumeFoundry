import { NextResponse } from 'next/server';
import simpleGit from 'simple-git';
import fs from 'fs/promises';
import path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';

const WORKSPACE_PATH = process.env.WORKSPACE_PATH || './workspace/resumes';
const USE_MCP = process.env.USE_MCP === 'true';
const MCP_PROXY_URL = process.env.MCP_PROXY_URL || 'http://localhost:3001';

interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  modules: {
    nextjs: ModuleHealth;
    gemini: ModuleHealth;
    git: ModuleHealth;
    workspace: ModuleHealth;
    mcp: ModuleHealth;
    pdf: ModuleHealth;
  };
  summary: {
    healthy: number;
    degraded: number;
    unhealthy: number;
    total: number;
  };
}

interface ModuleHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  message: string;
  details?: any;
  responseTime?: number;
}

export async function GET() {
  const startTime = Date.now();
  const healthStatus: HealthStatus = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    modules: {
      nextjs: { status: 'healthy', message: 'Next.js server running' },
      gemini: { status: 'unhealthy', message: 'Not checked' },
      git: { status: 'unhealthy', message: 'Not checked' },
      workspace: { status: 'unhealthy', message: 'Not checked' },
      mcp: { status: 'unhealthy', message: 'Not checked' },
      pdf: { status: 'unhealthy', message: 'Not checked' },
    },
    summary: {
      healthy: 1,
      degraded: 0,
      unhealthy: 5,
      total: 6
    }
  };

  // Check all modules in parallel
  const checks = await Promise.allSettled([
    checkGemini(),
    checkGit(),
    checkWorkspace(),
    checkMCP(),
    checkPDF()
  ]);

  // Process results
  healthStatus.modules.gemini = checks[0].status === 'fulfilled' ? checks[0].value : { status: 'unhealthy', message: 'Check failed' };
  healthStatus.modules.git = checks[1].status === 'fulfilled' ? checks[1].value : { status: 'unhealthy', message: 'Check failed' };
  healthStatus.modules.workspace = checks[2].status === 'fulfilled' ? checks[2].value : { status: 'unhealthy', message: 'Check failed' };
  healthStatus.modules.mcp = checks[3].status === 'fulfilled' ? checks[3].value : { status: 'unhealthy', message: 'Check failed' };
  healthStatus.modules.pdf = checks[4].status === 'fulfilled' ? checks[4].value : { status: 'unhealthy', message: 'Check failed' };

  // Calculate summary
  const modules = Object.values(healthStatus.modules);
  healthStatus.summary = {
    healthy: modules.filter(m => m.status === 'healthy').length,
    degraded: modules.filter(m => m.status === 'degraded').length,
    unhealthy: modules.filter(m => m.status === 'unhealthy').length,
    total: modules.length
  };

  // Determine overall status
  if (healthStatus.summary.unhealthy > 2) {
    healthStatus.status = 'unhealthy';
  } else if (healthStatus.summary.unhealthy > 0 || healthStatus.summary.degraded > 0) {
    healthStatus.status = 'degraded';
  } else {
    healthStatus.status = 'healthy';
  }

  const responseTime = Date.now() - startTime;
  
  return NextResponse.json({
    ...healthStatus,
    responseTime: `${responseTime}ms`
  }, {
    status: healthStatus.status === 'healthy' ? 200 : 503
  });
}

// Check Gemini AI API
async function checkGemini(): Promise<ModuleHealth> {
  const startTime = Date.now();
  
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return {
        status: 'unhealthy',
        message: 'GEMINI_API_KEY not configured',
        responseTime: Date.now() - startTime
      };
    }

    // Try to initialize the client
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp' });

    // Quick test with minimal token usage
    const result = await model.generateContent('Test');
    const response = await result.response;
    
    if (response) {
      return {
        status: 'healthy',
        message: 'Gemini API responding',
        details: {
          model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
          configured: true
        },
        responseTime: Date.now() - startTime
      };
    }

    return {
      status: 'degraded',
      message: 'Gemini API responded but with unexpected format',
      responseTime: Date.now() - startTime
    };

  } catch (error: any) {
    if (error.message?.includes('API_KEY_INVALID')) {
      return {
        status: 'unhealthy',
        message: 'Invalid Gemini API key',
        responseTime: Date.now() - startTime
      };
    }

    return {
      status: 'degraded',
      message: 'Gemini API error (may be rate limited)',
      details: error.message,
      responseTime: Date.now() - startTime
    };
  }
}

// Check Git functionality
async function checkGit(): Promise<ModuleHealth> {
  const startTime = Date.now();
  
  try {
    const git = simpleGit();
    
    // Check if git is available
    const version = await git.version();
    
    if (!version) {
      return {
        status: 'unhealthy',
        message: 'Git not found',
        responseTime: Date.now() - startTime
      };
    }

    return {
      status: 'healthy',
      message: 'Git available',
      details: {
        version: version.major + '.' + version.minor + '.' + version.patch,
        installed: true
      },
      responseTime: Date.now() - startTime
    };

  } catch (error: any) {
    return {
      status: 'unhealthy',
      message: 'Git not available',
      details: error.message,
      responseTime: Date.now() - startTime
    };
  }
}

// Check Workspace and Git Repository
async function checkWorkspace(): Promise<ModuleHealth> {
  const startTime = Date.now();
  
  try {
    // Check if workspace directory exists
    try {
      await fs.access(WORKSPACE_PATH);
    } catch {
      return {
        status: 'degraded',
        message: 'Workspace not initialized (no Git repo connected)',
        details: {
          path: WORKSPACE_PATH,
          exists: false
        },
        responseTime: Date.now() - startTime
      };
    }

    // Check if it's a git repository
    const git = simpleGit(WORKSPACE_PATH);
    const isRepo = await git.checkIsRepo();

    if (!isRepo) {
      return {
        status: 'degraded',
        message: 'Workspace exists but not a Git repository',
        details: {
          path: WORKSPACE_PATH,
          isRepo: false
        },
        responseTime: Date.now() - startTime
      };
    }

    // Check repository status
    const status = await git.status();
    const remotes = await git.getRemotes();

    // Count resumes
    const resumesPath = path.join(WORKSPACE_PATH, 'resumes');
    let resumeCount = 0;
    try {
      const files = await fs.readdir(resumesPath);
      resumeCount = files.filter(f => f.endsWith('.json') && f !== '.metadata.json').length;
    } catch {
      resumeCount = 0;
    }

    return {
      status: 'healthy',
      message: 'Git repository connected and operational',
      details: {
        path: WORKSPACE_PATH,
        isRepo: true,
        branch: status.current,
        hasRemote: remotes.length > 0,
        remoteName: remotes[0]?.name || 'none',
        resumeCount,
        isClean: status.isClean()
      },
      responseTime: Date.now() - startTime
    };

  } catch (error: any) {
    return {
      status: 'unhealthy',
      message: 'Workspace check failed',
      details: error.message,
      responseTime: Date.now() - startTime
    };
  }
}

// Check MCP Bridge Server
async function checkMCP(): Promise<ModuleHealth> {
  const startTime = Date.now();

  if (!USE_MCP) {
    return {
      status: 'degraded',
      message: 'MCP disabled (using mammoth.js fallback)',
      details: {
        enabled: false,
        fallback: 'mammoth.js'
      },
      responseTime: Date.now() - startTime
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(`${MCP_PROXY_URL}/health`, {
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      return {
        status: 'healthy',
        message: 'MCP Bridge Server responding',
        details: {
          url: MCP_PROXY_URL,
          enabled: true,
          ...data
        },
        responseTime: Date.now() - startTime
      };
    }

    return {
      status: 'degraded',
      message: 'MCP Bridge Server returned error',
      details: {
        url: MCP_PROXY_URL,
        statusCode: response.status
      },
      responseTime: Date.now() - startTime
    };

  } catch (error: any) {
    if (error.name === 'AbortError') {
      return {
        status: 'unhealthy',
        message: 'MCP Bridge Server timeout (not running?)',
        details: {
          url: MCP_PROXY_URL,
          error: 'Connection timeout'
        },
        responseTime: Date.now() - startTime
      };
    }

    return {
      status: 'unhealthy',
      message: 'MCP Bridge Server not reachable',
      details: {
        url: MCP_PROXY_URL,
        error: error.message,
        suggestion: 'Run: npm run mcp-bridge'
      },
      responseTime: Date.now() - startTime
    };
  }
}

// Check PDF Generation (Puppeteer)
async function checkPDF(): Promise<ModuleHealth> {
  const startTime = Date.now();

  try {
    // Try to import puppeteer
    const puppeteer = await import('puppeteer');

    if (!puppeteer) {
      return {
        status: 'unhealthy',
        message: 'Puppeteer not installed',
        responseTime: Date.now() - startTime
      };
    }

    // Check if Chromium is downloaded
    // Note: This doesn't actually launch browser to save resources
    return {
      status: 'healthy',
      message: 'Puppeteer available',
      details: {
        installed: true,
        note: 'PDF generation ready'
      },
      responseTime: Date.now() - startTime
    };

  } catch (error: any) {
    return {
      status: 'unhealthy',
      message: 'Puppeteer not available',
      details: error.message,
      responseTime: Date.now() - startTime
    };
  }
}

