import React, { useEffect, useState } from 'react';

interface FloatingElementProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
}

export const FloatingElement: React.FC<FloatingElementProps> = ({
  children,
  delay = 0,
  duration = 6,
  className = ""
}) => {
  return (
    <div
      className={`animate-float ${className}`}
      style={{
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`
      }}
    >
      {children}
    </div>
  );
};

interface GlowingCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}

export const GlowingCard: React.FC<GlowingCardProps> = ({
  children,
  className = "",
  glowColor = "blue",
  ...rest
}) => {
  const glowColors = {
    blue: "shadow-blue-500/25",
    purple: "shadow-purple-500/25",
    pink: "shadow-pink-500/25",
    cyan: "shadow-cyan-500/25",
    emerald: "shadow-emerald-500/25",
    navy: "shadow-[#003B5C]/25",
    orange: "shadow-[#FF6A00]/25",
    red: "shadow-[#e53535]/25",
  };

  return (
    <div
      className={`
        relative overflow-hidden rounded-3xl backdrop-blur-2xl border border-white/20 dark:border-gray-700/30
        hover:shadow-2xl ${glowColors[glowColor as keyof typeof glowColors]} 
        transition-all duration-500 transform hover:-translate-y-2 group
        before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/5 before:to-transparent
        before:translate-x-[-100%] hover:before:translate-x-[100%] before:transition-transform before:duration-1000
        ${className}
      `}
      {...rest}
    >
      {children}
    </div>
  );
};

interface PulsingDotProps {
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PulsingDot: React.FC<PulsingDotProps> = ({
  color = "blue",
  size = "md",
  className = ""
}) => {
  const colors = {
    blue: "bg-blue-500",
    purple: "bg-purple-500",
    pink: "bg-pink-500",
    cyan: "bg-cyan-500",
    emerald: "bg-emerald-500",
    orange: "bg-orange-500",
    navy: "bg-[#003B5C]",
    red: "bg-[#e53535]",
  };

  const sizes = {
    sm: "w-2 h-2",
    md: "w-3 h-3",
    lg: "w-4 h-4"
  };

  return (
    <span className={`
      ${sizes[size]} ${colors[color as keyof typeof colors]} 
      rounded-full animate-pulse inline-block ${className}
    `} />
  );
};

interface TypewriterTextProps {
  text: string;
  delay?: number;
  speed?: number;
  className?: string;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  delay = 0,
  speed = 50,
  className = ""
}) => {
  const [displayText, setDisplayText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentIndex < text.length) {
        setDisplayText(prev => prev + text[currentIndex]);
        setCurrentIndex(prev => prev + 1);
      }
    }, currentIndex === 0 ? delay : speed);

    return () => clearTimeout(timer);
  }, [currentIndex, text, delay, speed]);

  return (
    <span className={className}>
      {displayText}
      <span className="animate-pulse">|</span>
    </span>
  );
};

interface ParticleFieldProps {
  particleCount?: number;
  className?: string;
}

export const ParticleField: React.FC<ParticleFieldProps> = ({
  particleCount = 20,
  className = ""
}) => {
  const particles = Array.from({ length: particleCount }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    animationDelay: Math.random() * 5,
    animationDuration: 3 + Math.random() * 4,
    size: 1 + Math.random() * 3,
  }));

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute w-1 h-1 bg-blue-400/30 dark:bg-blue-300/20 rounded-full animate-float"
          style={{
            left: `${particle.left}%`,
            animationDelay: `${particle.animationDelay}s`,
            animationDuration: `${particle.animationDuration}s`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
          }}
        />
      ))}
    </div>
  );
};

interface MorphingShapeProps {
  className?: string;
}

export const MorphingShape: React.FC<MorphingShapeProps> = ({ className = "" }) => {
  return (
    <div className={`relative ${className}`}>
      <svg
        width="100"
        height="100"
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="morphGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e53535" stopOpacity="0.6">
              <animate attributeName="stop-color" values="#e53535;#F04F50;#FF6A00;#06b6d4;#e53535" dur="8s" repeatCount="indefinite" />
            </stop>
            <stop offset="100%" stopColor="#FF6A00" stopOpacity="0.3">
              <animate attributeName="stop-color" values="#FF6A00;#06b6d4;#10b981;#F04F50;#FF6A00" dur="8s" repeatCount="indefinite" />
            </stop>
          </linearGradient>
        </defs>
        <path
          fill="url(#morphGradient)"
          d="M50,10 C60,10 70,20 70,30 C80,30 90,40 90,50 C90,60 80,70 70,70 C60,80 40,80 30,70 C20,70 10,60 10,50 C10,40 20,30 30,30 C30,20 40,10 50,10 Z"
        >
          <animate
            attributeName="d"
            values="M50,10 C60,10 70,20 70,30 C80,30 90,40 90,50 C90,60 80,70 70,70 C60,80 40,80 30,70 C20,70 10,60 10,50 C10,40 20,30 30,30 C30,20 40,10 50,10 Z;
                    M50,5 C65,5 75,15 80,25 C85,25 95,35 95,50 C95,65 85,75 75,80 C65,85 35,85 25,80 C15,75 5,65 5,50 C5,35 15,25 25,25 C25,15 35,5 50,5 Z;
                    M50,15 C55,15 65,25 65,35 C75,35 85,45 85,50 C85,55 75,65 65,65 C55,75 45,75 35,65 C25,65 15,55 15,50 C15,45 25,35 35,35 C35,25 45,15 50,15 Z;
                    M50,10 C60,10 70,20 70,30 C80,30 90,40 90,50 C90,60 80,70 70,70 C60,80 40,80 30,70 C20,70 10,60 10,50 C10,40 20,30 30,30 C30,20 40,10 50,10 Z"
            dur="6s"
            repeatCount="indefinite"
          />
        </path>
      </svg>
    </div>
  );
};

// Export all components individually for better tree-shaking
