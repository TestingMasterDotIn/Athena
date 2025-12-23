import React, { useState, useEffect, useRef } from 'react';

interface CountUpProps {
  end: number;
  start?: number;
  duration?: number;
  delay?: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  className?: string;
  onComplete?: () => void;
}

export const CountUp: React.FC<CountUpProps> = ({
  end,
  start = 0,
  duration = 2000,
  delay = 0,
  suffix = '',
  prefix = '',
  decimals = 0,
  className = '',
  onComplete,
}) => {
  const [count, setCount] = useState(start);
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef<HTMLDivElement>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasStarted.current) {
          setIsVisible(true);
          hasStarted.current = true;
        }
      },
      { threshold: 0.1 }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const startTime = Date.now() + delay;
    const endTime = startTime + duration;

    const timer = setInterval(() => {
      const now = Date.now();
      
      if (now < startTime) return;
      
      if (now >= endTime) {
        setCount(end);
        clearInterval(timer);
        onComplete?.();
        return;
      }

      const progress = (now - startTime) / duration;
      // Easing function for smooth animation (easeOutQuart)
      const easeOut = 1 - Math.pow(1 - progress, 4);
      const currentCount = start + (end - start) * easeOut;
      
      setCount(currentCount);
    }, 16); // ~60fps

    return () => clearInterval(timer);
  }, [isVisible, start, end, duration, delay, onComplete]);

  const formatNumber = (num: number) => {
    return num.toFixed(decimals);
  };

  return (
    <div ref={elementRef} className={className}>
      {prefix}{formatNumber(count)}{suffix}
    </div>
  );
};

// Special variant for percentage values
interface CountUpPercentageProps extends Omit<CountUpProps, 'end' | 'suffix'> {
  value: number; // e.g., 99.9 for 99.9%
}

export const CountUpPercentage: React.FC<CountUpPercentageProps> = ({
  value,
  decimals = 1,
  ...props
}) => {
  return <CountUp end={value} suffix="%" decimals={decimals} {...props} />;
};

// Special variant for large numbers with K/M formatting
interface CountUpLargeProps extends Omit<CountUpProps, 'end' | 'suffix'> {
  value: number; // Raw number, e.g., 50000
  showPlus?: boolean;
}

export const CountUpLarge: React.FC<CountUpLargeProps> = ({
  value,
  showPlus = false,
  ...props
}) => {
  let displayValue = value;
  let suffix = '';

  if (value >= 1000000) {
    displayValue = value / 1000000;
    suffix = 'M';
  } else if (value >= 1000) {
    displayValue = value / 1000;
    suffix = 'K';
  }

  if (showPlus) {
    suffix += '+';
  }

  return (
    <CountUp 
      end={displayValue} 
      suffix={suffix} 
      decimals={displayValue < 10 ? 1 : 0}
      {...props} 
    />
  );
};
