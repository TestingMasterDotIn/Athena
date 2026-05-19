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
          transition-all duration-500 ease-out backdrop-blur-xl backdrop-saturate-150 border-b
          ${isScrolled
            ? 'bg-white/70 dark:bg-black/70 border-zinc-200/50 dark:border-white/5 shadow-sm'
            : 'bg-transparent border-transparent'
          }
        `}
      >
        <div className="container mx-auto px-4 sm:px-6 max-w-[1400px]">
          <div
            className={`
              flex items-center justify-center relative transition-all duration-500 ease-out
              ${isScrolled
                ? 'py-2'
                : 'py-4'
              }
            `}
          >
            {/* Theme Toggle - Minimalist */}
            <div
              className={`
                absolute right-0 sm:right-2 lg:right-4 transition-all duration-500 ease-out
                ${isScrolled
                  ? 'scale-90 opacity-80 hover:opacity-100'
                  : 'scale-100'
                }
              `}
            >
              <div className="bg-zinc-100/50 dark:bg-zinc-800/50 backdrop-blur-md rounded-full border border-black/5 dark:border-white/10 p-1.5 shadow-sm hover:shadow transition-all">
                <ThemeToggle />
              </div>
            </div>

            {/* Navigation Tabs - Centered */}
            <div
              className={`
                transition-all duration-500 ease-out flex items-center
                ${isScrolled
                  ? 'scale-95'
                  : 'scale-100'
                }
              `}
            >
              <NavigationTabs
                variant={isScrolled ? "compact" : "pills"}
              />
              {/* Global Header Actions Portal Target */}
              <div id="global-header-actions" className="ml-4"></div>
            </div>

            {/* Action buttons (if any) - Positioned after navigation */}
            {actions && (
              <div className="ml-4">
                {actions}
              </div>
            )}
          </div>
        </div>

        {/* Ultra-thin loading/progress indicator style line when scrolled */}
        {isScrolled && (
          <div
            className={`
              absolute bottom-0 left-0 h-[1px] bg-gradient-to-r from-transparent via-violet-500/50 to-transparent transition-all duration-500
              ${isScrollingUp ? 'w-full opacity-100' : 'w-0 opacity-0'}
            `}
          />
        )}
      </div>
    </div>
  );
};

export default ScrollingNavigation;
