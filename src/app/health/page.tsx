'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

interface ModuleHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  message: string;
  details?: unknown;
  responseTime?: number;
}

interface HealthData {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  responseTime: string;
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

export default function HealthPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [probingGemini, setProbingGemini] = useState(false);

  /**
   * `probe` sends a real prompt to Gemini. The passive check reports only
   * whether a key is configured — this page used to spend API quota on every
   * load and every auto-refresh tick, and a rate-limited reply then showed the
   * key as broken.
   */
  const fetchHealth = useCallback(async (probe = false) => {
    try {
      const res = await fetch(probe ? '/api/health?probe=gemini' : '/api/health');
      setHealth(await res.json());
    } catch (error) {
      console.error('Failed to fetch health:', error);
    } finally {
      setLoading(false);
      setProbingGemini(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => fetchHealth(), 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchHealth]);

  const handleProbeGemini = () => {
    setProbingGemini(true);
    fetchHealth(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'degraded':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'unhealthy':
        return 'text-red-600 bg-red-50 border-red-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return '✓';
      case 'degraded':
        return '⚠';
      case 'unhealthy':
        return '✗';
      default:
        return '?';
    }
  };

  const formatUptime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hours}h ${minutes}m ${secs}s`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Checking system health...</p>
        </div>
      </div>
    );
  }

  if (!health) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 font-medium">Failed to load health status</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6 border border-gray-200">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">System Health Dashboard</h1>
              <p className="text-gray-600">Real-time status of all application modules</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  autoRefresh
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {autoRefresh ? '⟳ Auto-refresh ON' : 'Auto-refresh OFF'}
              </button>
              <button
                onClick={() => fetchHealth()}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium hover:shadow-lg transition-all"
              >
                Refresh Now
              </button>
            </div>
          </div>

          {/* Overall Status */}
          <div className={`p-6 rounded-xl border-2 ${getStatusColor(health.status)}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-4xl">{getStatusIcon(health.status)}</div>
                <div>
                  <h2 className="text-2xl font-bold capitalize">{health.status}</h2>
                  <p className="text-sm opacity-75">
                    {health.summary.healthy} healthy, {health.summary.degraded} degraded, {health.summary.unhealthy} unhealthy
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm opacity-75">Uptime</p>
                <p className="text-xl font-bold">{formatUptime(health.uptime)}</p>
                <p className="text-xs opacity-75 mt-1">Response: {health.responseTime}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Module Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(health.modules).map(([name, module]) => (
            <div
              key={name}
              className="bg-white rounded-xl shadow-lg p-6 border-2 border-gray-200 hover:shadow-xl transition-all"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-2xl border-2 ${getStatusColor(module.status)}`}>
                    {getStatusIcon(module.status)}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg capitalize">{name}</h3>
                    <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(module.status)}`}>
                      {module.status}
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-gray-700 mb-3">{module.message}</p>

              {module.responseTime && (
                <p className="text-xs text-gray-500 mb-2">
                  Response time: {module.responseTime}ms
                </p>
              )}

              {name === 'gemini' && (
                <button
                  onClick={handleProbeGemini}
                  disabled={probingGemini}
                  className="mb-3 px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-all disabled:opacity-50"
                >
                  {probingGemini ? 'Testing…' : 'Send a test request'}
                </button>
              )}

              {module.details != null && (
                <details className="mt-3">
                  <summary className="text-sm text-blue-600 cursor-pointer hover:underline">
                    View details
                  </summary>
                  <pre className="mt-2 p-3 bg-gray-50 rounded text-xs overflow-x-auto text-gray-900">
                    {JSON.stringify(module.details, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>

        {/* Footer Info */}
        <div className="mt-6 bg-white rounded-xl shadow-lg p-6 border border-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-gray-600 text-sm">Last Updated</p>
              <p className="font-bold text-gray-900">{new Date(health.timestamp).toLocaleString()}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Total Modules</p>
              <p className="font-bold text-gray-900">{health.summary.total}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Health Score</p>
              <p className="font-bold text-gray-900">
                {Math.round((health.summary.healthy / health.summary.total) * 100)}%
              </p>
            </div>
          </div>
        </div>

        {/* Back to Home */}
        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-block px-6 py-3 bg-gradient-to-r from-gray-700 to-gray-900 text-white rounded-lg font-medium hover:shadow-lg transition-all"
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

