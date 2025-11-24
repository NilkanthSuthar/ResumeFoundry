'use client';

interface SectionStatsProps {
  text: string;
  label?: string;
}

export default function SectionStats({ text, label = 'Section' }: SectionStatsProps) {
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charCount = text.length;
  
  // Determine color based on length
  const getColor = () => {
    if (wordCount > 100) return 'text-red-600';
    if (wordCount > 50) return 'text-yellow-600';
    return 'text-green-600';
  };

  return (
    <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
      <span className={`font-medium ${getColor()}`}>
        {wordCount} words
      </span>
      <span className="text-gray-400">•</span>
      <span className="text-gray-500">
        {charCount} characters
      </span>
    </div>
  );
}

