import React, { useState, useEffect, useRef } from 'react';
import NavigationTabs from './NavigationTabs';
import { ThemeToggle } from './ThemeToggle';

interface ScrollingNavigationProps {
  className?: string;
  actions?: React.ReactNode; // Added to allow passing action buttons like refresh
}

const ScrollingNavigation: React.FC<ScrollingNavigationProps> = ({ className = '', actions }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isScrollingUp, setIsScrollingUp] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrollThreshold = 50;
      
      // Clear any existing timeout
      if (scrollTimeout.current) {
        clearTimeout(scrollTimeout.current);
      }

      // Determine scroll direction
      const scrollingUp = currentScrollY < lastScrollY.current;
      const scrollingDown = currentScrollY > lastScrollY.current;

      // Update scroll state
      setIsScrolled(currentScrollY > scrollThreshold);
      
      // Show/hide navigation based on scroll direction
      if (scrollingUp && currentScrollY > scrollThreshold) {
        setIsVisible(true);
        setIsScrollingUp(true);
      } else if (scrollingDown && currentScrollY > scrollThreshold) {
        setIsVisible(false);
        setIsScrollingUp(false);
      }

      // If we're at the top, always show the nav
      if (currentScrollY <= scrollThreshold) {
        setIsVisible(true);
        setIsScrollingUp(false);
      }

      // Set a timeout to reset scrolling up state
      scrollTimeout.current = setTimeout(() => {
        setIsScrollingUp(false);
      }, 150);

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Initial call to set state
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimeout.current) {
        clearTimeout(scrollTimeout.current);
      }
    };
  }, []);

  return (
    <div
      className={`
        fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-out
        ${isVisible ? 'translate-y-0' : '-translate-y-full'}
        ${className}
      `}
    >
      <div
        className={`
          transition-all duration-500 ease-out backdrop-blur-xl border-b
          ${isScrolled 
            ? 'bg-white/80 dark:bg-slate-950/80 border-gray-200/50 dark:border-gray-800/50 shadow-lg' 
            : 'bg-transparent border-transparent'
          }
        `}
      >
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
          <div
            className={`
              flex items-center justify-center relative transition-all duration-500 ease-out
              ${isScrolled 
                ? 'py-2 sm:py-3' 
                : 'py-3 sm:py-4 lg:py-6'
              }
            `}
          >
            {/* Theme Toggle - Positioned absolutely on the right */}
            <div
              className={`
                absolute right-0 sm:right-2 lg:right-4 transition-all duration-500 ease-out backdrop-blur-xl rounded-2xl border shadow-lg
                ${isScrolled 
                  ? 'bg-white/60 dark:bg-slate-900/60 border-white/20 dark:border-gray-700/30 p-2 scale-90' 
                  : 'bg-white/80 dark:bg-slate-900/80 border-white/20 dark:border-gray-700/30 p-2 scale-100'
                }
              `}
            >
              <ThemeToggle />
            </div>

            {/* Navigation Tabs - Centered */}
            <div
              className={`
                transition-all duration-500 ease-out
                ${isScrolled 
                  ? 'scale-90 opacity-90' 
                  : 'scale-100 opacity-100'
                }
              `}
            >
              <NavigationTabs 
                variant={isScrolled ? "compact" : "pills"}
              />
            </div>

            {/* Action buttons (if any) - Positioned after navigation */}
            {actions && (
              <div className="ml-4">
                {actions}
              </div>
            )}
          </div>
        </div>

        {/* Enhanced scroll indicator */}
        {isScrolled && (
          <div
            className={`
              absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-500 transition-all duration-500
              ${isScrollingUp ? 'w-full opacity-100' : 'w-0 opacity-50'}
            `}
          />
        )}
      </div>
    </div>
  );
};

export default ScrollingNavigation;
