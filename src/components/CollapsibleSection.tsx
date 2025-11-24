'use client';

import { useState, ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  gradient?: string;
  delay?: string;
}

export default function CollapsibleSection({
  title,
  icon,
  children,
  defaultOpen = true,
  gradient = 'from-blue-500 to-purple-500',
  delay = '0s'
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="space-y-4 animate-scale-in" style={{ animationDelay: delay }}>
      <div 
        className={`flex justify-between items-center border-b-2 border-gradient-to-r ${gradient} pb-3 cursor-pointer group`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          {icon}
          {title}
        </h2>
        <button
          type="button"
          className="text-gray-600 hover:text-gray-800 transition-colors p-2 rounded-lg hover:bg-gray-100"
        >
          {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>
      </div>
      
      {isOpen && (
        <div className="animate-fade-in">
          {children}
        </div>
      )}
    </section>
  );
}

