interface ResumeMetadata {
  id: string;
  name: string;
  fileName: string;
  category: string;
  lastModified: Date;
  commits: number;
  hasPDF: boolean;
}

interface ResumeCardProps {
  resume: ResumeMetadata;
  onOpen: (id: string) => void;
}

export default function ResumeCard({ resume, onOpen }: ResumeCardProps) {
  const categoryColors: Record<string, string> = {
    'Frontend': 'from-blue-500 to-cyan-500',
    'Backend': 'from-green-500 to-teal-500',
    'Full Stack': 'from-purple-500 to-pink-500',
    'ML/AI': 'from-orange-500 to-red-500',
    'DevOps': 'from-indigo-500 to-blue-500',
    'Data Science': 'from-yellow-500 to-orange-500',
    'default': 'from-gray-500 to-gray-600'
  };

  const colorClass = categoryColors[resume.category] || categoryColors['default'];

  return (
    <div
      onClick={() => onOpen(resume.id)}
      className="bg-white rounded-xl border-2 border-gray-200 p-6 hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer group"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
            {resume.name}
          </h3>
          <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold text-white bg-gradient-to-r ${colorClass}`}>
            {resume.category}
          </span>
        </div>
        {resume.hasPDF && (
          <div className="flex items-center gap-1 text-green-600 bg-green-50 px-2 py-1 rounded-lg">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
            </svg>
            <span className="text-xs font-medium">PDF</span>
          </div>
        )}
      </div>

      <div className="space-y-2 text-sm text-gray-600">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Modified {new Date(resume.lastModified).toLocaleDateString()}</span>
        </div>
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
          <span>{resume.commits} commits</span>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center text-blue-600 font-medium text-sm group-hover:translate-x-1 transition-transform">
          <span>Open Editor</span>
          <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </div>
  );
}

export type { ResumeMetadata };

