import React from 'react';
import ScrollingNavigation from './ScrollingNavigation';

interface PageLayoutProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * A consistent page layout component that includes the scrolling navigation
 * To be used across all main route pages for a consistent experience
 */
const PageLayout: React.FC<PageLayoutProps> = ({ children, className = '' }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 relative overflow-hidden">
      {/* Scrolling Navigation */}
      <ScrollingNavigation />

      {/* iOS-style background elements */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.1),_transparent_50%)]" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/40 via-transparent to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-purple-100/40 via-transparent to-transparent dark:from-purple-900/20 rounded-full blur-3xl" />
      
      {/* Content with padding for fixed navigation */}
      <div className="container mx-auto px-6 py-6 relative z-10">
        <div className="pt-20 ${className}">
          {children}
        </div>
      </div>
    </div>
  );
};

export default PageLayout;
