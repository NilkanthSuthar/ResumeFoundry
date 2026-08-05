'use client';

import { useState } from 'react';

interface ImportModalProps {
  onClose: () => void;
  onSuccess: (resumeId: string) => void;
}

export default function ImportModal({ onClose, onSuccess }: ImportModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeName, setResumeName] = useState('');
  const [category, setCategory] = useState('General');
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [imported, setImported] = useState(false);
  const [extractionMethod, setExtractionMethod] = useState<string | null>(null);

  const categories = [
    'General',
    'Frontend',
    'Backend',
    'Full Stack',
    'ML/AI',
    'DevOps',
    'Data Science'
  ];

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.endsWith('.docx')) {
        setError('Please select a .docx file');
        return;
      }
      setSelectedFile(file);
      setError('');
      
      // Auto-populate resume name from filename
      const nameWithoutExt = file.name.replace('.docx', '');
      setResumeName(nameWithoutExt);
    }
  };

  const handleExtract = async () => {
    if (!selectedFile) {
      setError('Please select a DOCX file');
      return;
    }

    setExtracting(true);
    setError('');

    try {
      // Send file directly to MCP endpoint
      const formData = new FormData();
      formData.append('file', selectedFile);
      
      const mcpResponse = await fetch('/api/mcp/extract-text', {
        method: 'POST',
        body: formData,
      });
      
      if (!mcpResponse.ok) {
        const errorData = await mcpResponse.json();
        throw new Error(errorData.error || 'Failed to extract text from DOCX');
      }
      
      const mcpData = await mcpResponse.json();
      setExtractedText(mcpData.text);
      setExtractionMethod(mcpData.method || null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not read that document. Check that it is a valid .docx file.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleImport = async () => {
    if (!extractedText) {
      setError('Please extract text first');
      return;
    }

    setLoading(true);
    setParsing(true);
    setError('');

    try {
      const response = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extractedText,
          name: resumeName,
          category,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Import failed');
      }

      setImported(true);

      // Brief pause so the success state is visible before the editor replaces it.
      setTimeout(() => onSuccess(data.id), 1000);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'The import failed. Please try again.'
      );
      setLoading(false);
      setParsing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center sticky top-0 bg-white">
          <h3 className="text-2xl font-bold text-gray-900">Import Resume from DOCX</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Instructions */}
          <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-900 mb-2">How to Import:</h4>
            <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
              <li>Choose your DOCX resume</li>
              <li>Extract the text from it</li>
              <li>Review — and correct — what came out</li>
              <li>Give the resume a name and category</li>
              <li>Import &amp; Parse turns the text into structured JSON</li>
            </ol>
          </div>

          {/* File Picker */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Select DOCX File
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <input
                  type="file"
                  accept=".docx"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="docx-file-input"
                />
                <label
                  htmlFor="docx-file-input"
                  className="flex items-center justify-center w-full p-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 cursor-pointer transition-all bg-gray-50 hover:bg-blue-50"
                >
                  <div className="text-center">
                    {selectedFile ? (
                      <div className="flex items-center gap-2 text-gray-700">
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span className="font-medium">{selectedFile.name}</span>
                        <span className="text-xs text-gray-500">({(selectedFile.size / 1024).toFixed(1)} KB)</span>
                      </div>
                    ) : (
                      <div className="text-gray-500">
                        <svg className="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        <span className="text-sm">Click to choose DOCX file</span>
                      </div>
                    )}
                  </div>
                </label>
              </div>
              <button
                onClick={handleExtract}
                disabled={extracting || !selectedFile}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
              >
                {extracting ? (
                  <>
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Extracting...
                  </>
                ) : (
                  'Extract Text'
                )}
              </button>
            </div>
          </div>

          {/* Extracted Text Preview */}
          {extractedText && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Extracted Text
                {extractionMethod && (
                  <span className="ml-2 font-normal text-xs text-gray-500">
                    via {extractionMethod}
                  </span>
                )}
              </label>
              <textarea
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                className="w-full h-48 p-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
            </div>
          )}

          {/* Resume Details */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Resume Name
              </label>
              <input
                type="text"
                value={resumeName}
                onChange={(e) => setResumeName(e.target.value)}
                placeholder="Auto-detected from resume"
                className="w-full p-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="p-4 bg-red-50 border-2 border-red-200 rounded-lg">
              <p className="text-sm text-red-600 font-medium">{error}</p>
            </div>
          )}

          {/* Parsing Status */}
          {parsing && (
            <div className="p-4 bg-blue-50 border-2 border-blue-200 rounded-lg flex items-center gap-3">
              <svg className="animate-spin h-5 w-5 text-blue-600" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-blue-800 font-medium">Parsing with Gemini AI...</span>
            </div>
          )}

          {/* Success Display */}
          {imported && (
            <div className="p-4 bg-green-50 border-2 border-green-200 rounded-lg">
              <p className="text-sm text-green-700 font-medium">
                ✓ Parsed — opening the editor…
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-6 border-t border-gray-200 flex gap-3 justify-end bg-gray-50">
          <button
            onClick={onClose}
            className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-100 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleImport}
            disabled={loading || !extractedText}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Importing...
              </>
            ) : (
              'Import & Parse'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

