import React, { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Fade in animation wrapper
export const FadeIn: React.FC<{ children: ReactNode; delay?: number }> = ({ children, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    transition={{ duration: 0.3, delay }}
  >
    {children}
  </motion.div>
);

// Slide in from side
export const SlideIn: React.FC<{ 
  children: ReactNode; 
  direction?: 'left' | 'right' | 'up' | 'down';
  delay?: number;
}> = ({ children, direction = 'left', delay = 0 }) => {
  const variants = {
    left: { initial: { x: -50 }, animate: { x: 0 } },
    right: { initial: { x: 50 }, animate: { x: 0 } },
    up: { initial: { y: -50 }, animate: { y: 0 } },
    down: { initial: { y: 50 }, animate: { y: 0 } }
  };

  const variant = variants[direction];

  return (
    <motion.div
      initial={{ opacity: 0, ...variant.initial }}
      animate={{ opacity: 1, ...variant.animate }}
      transition={{ duration: 0.4, delay }}
    >
      {children}
    </motion.div>
  );
};

// Scale animation for cards
export const ScaleIn: React.FC<{ children: ReactNode; delay?: number }> = ({ children, delay = 0 }) => (
  <motion.div
    initial={{ scale: 0.95, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    whileHover={{ scale: 1.02 }}
    transition={{ duration: 0.2, delay }}
  >
    {children}
  </motion.div>
);

// Stagger children animations
export const StaggerChildren: React.FC<{ children: ReactNode }> = ({ children }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={{
      visible: {
        transition: {
          staggerChildren: 0.1
        }
      }
    }}
  >
    {children}
  </motion.div>
);

// Number counter animation
export const AnimatedCounter: React.FC<{ value: number; duration?: number }> = ({ value, duration = 1 }) => {
  const [displayValue, setDisplayValue] = React.useState(0);

  React.useEffect(() => {
    const steps = 60;
    const increment = value / steps;
    let current = 0;
    
    const timer = setInterval(() => {
      current += increment;
      if (current >= value) {
        setDisplayValue(value);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(current));
      }
    }, (duration * 1000) / steps);

    return () => clearInterval(timer);
  }, [value, duration]);

  return <span>{displayValue.toLocaleString()}</span>;
};

// Progress bar animation
export const AnimatedProgress: React.FC<{ value: number; className?: string }> = ({ value, className = '' }) => (
  <div className={`w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden ${className}`}>
    <motion.div
      className="h-full bg-gradient-to-r from-blue-500 to-purple-600 rounded-full"
      initial={{ width: 0 }}
      animate={{ width: `${value}%` }}
      transition={{ duration: 0.8, ease: "easeOut" }}
    />
  </div>
);

// Page transition wrapper
export const PageTransition: React.FC<{ children: ReactNode }> = ({ children }) => (
  <AnimatePresence mode="wait">
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  </AnimatePresence>
);

// Hover card effect
export const HoverCard: React.FC<{ children: ReactNode; className?: string }> = ({ children, className = '' }) => (
  <motion.div
    className={className}
    whileHover={{ 
      scale: 1.02,
      boxShadow: "0 10px 30px rgba(0,0,0,0.1)"
    }}
    transition={{ type: "spring", stiffness: 300 }}
  >
    {children}
  </motion.div>
);

// Skeleton loading animation
export const SkeletonPulse: React.FC<{ className?: string }> = ({ className = '' }) => (
  <motion.div
    className={`bg-gray-200 dark:bg-gray-700 rounded ${className}`}
    animate={{
      opacity: [0.5, 1, 0.5],
    }}
    transition={{
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut"
    }}
  />
);