import { useState } from 'react';
import ResumeCard, { ResumeMetadata } from './ResumeCard';
import EmptyState from './EmptyState';
import { FileText, Upload } from 'lucide-react';

interface ResumeListProps {
  resumes: ResumeMetadata[];
  onOpenResume: (id: string) => void;
  onCreateNew: () => void;
  onImport: () => void;
}

export default function ResumeList({ resumes, onOpenResume, onCreateNew, onImport }: ResumeListProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Get unique categories
  const categories = ['All', ...Array.from(new Set(resumes.map(r => r.category)))];

  // Filter resumes by category and search
  const filteredResumes = resumes
    .filter(r => selectedCategory === 'All' || r.category === selectedCategory)
    .filter(r => 
      searchQuery === '' || 
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.category.toLowerCase().includes(searchQuery.toLowerCase())
    );

  return (
    <div className="max-w-7xl mx-auto p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Your Resumes</h2>
          <p className="text-gray-700 mt-1">{filteredResumes.length} resume{filteredResumes.length !== 1 ? 's' : ''} {selectedCategory !== 'All' ? `in ${selectedCategory}` : 'in your repository'}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onImport}
            className="flex items-center gap-2 px-5 py-2.5 bg-white border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:border-blue-500 hover:text-blue-600 hover:shadow-md transition-all duration-200"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Import DOCX
          </button>
          <button
            onClick={onCreateNew}
            className="btn-lift flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium shadow-md hover:shadow-xl transition-all duration-200"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create New
          </button>
        </div>
      </div>

      {/* Search and Filter */}
      {resumes.length > 0 && (
        <div className="mb-6 space-y-4">
          {/* Search Bar */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search resumes by name or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-3 pl-12 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-gray-900 bg-white"
            />
            <svg
              className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="flex gap-2 flex-wrap">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  selectedCategory === category
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md'
                    : 'bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-500'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      )}

      {resumes.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-8 h-8 text-gray-400" />}
          title="No resumes yet"
          description="Get started by creating a new resume from scratch or importing an existing DOCX file"
          actionLabel="Create New Resume"
          onAction={onCreateNew}
        />
      ) : filteredResumes.length === 0 ? (
        <EmptyState
          icon={<Upload className="w-8 h-8 text-gray-400" />}
          title={`No resumes in ${selectedCategory}`}
          description="Try selecting a different category or create a new resume"
          actionLabel="View All"
          onAction={() => setSelectedCategory('All')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredResumes.map((resume) => (
            <ResumeCard key={resume.id} resume={resume} onOpen={onOpenResume} />
          ))}
        </div>
      )}
    </div>
  );
}

