import React from 'react';

interface AnimatedAISvgProps {
  className?: string;
  size?: number;
}

export const AnimatedAISvg: React.FC<AnimatedAISvgProps> = ({ 
  className = "", 
  size = 120 
}) => {
  return (
    <div className={`relative ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-2xl"
      >
        {/* Animated background glow */}
        <defs>
          <radialGradient id="glowGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(99, 102, 241, 0.4)">
              <animate attributeName="stop-opacity" values="0.4;0.8;0.4" dur="3s" repeatCount="indefinite"/>
            </stop>
            <stop offset="100%" stopColor="rgba(99, 102, 241, 0)" />
          </radialGradient>
          
          <linearGradient id="brainGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1">
              <animate attributeName="stop-color" values="#6366f1;#8b5cf6;#ec4899;#6366f1" dur="4s" repeatCount="indefinite"/>
            </stop>
            <stop offset="50%" stopColor="#8b5cf6">
              <animate attributeName="stop-color" values="#8b5cf6;#ec4899;#06b6d4;#8b5cf6" dur="4s" repeatCount="indefinite"/>
            </stop>
            <stop offset="100%" stopColor="#ec4899">
              <animate attributeName="stop-color" values="#ec4899;#06b6d4;#6366f1;#ec4899" dur="4s" repeatCount="indefinite"/>
            </stop>
          </linearGradient>
          
          <linearGradient id="circuitGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8"/>
            <stop offset="50%" stopColor="#a855f7" stopOpacity="0.6"/>
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.8"/>
          </linearGradient>

          <filter id="neonGlow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge> 
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Animated background circle */}
        <circle 
          cx="60" 
          cy="60" 
          r="55" 
          fill="url(#glowGradient)"
          className="animate-pulse"
        />

        {/* Main AI Brain/Head Shape */}
        <g transform="translate(60, 60)">
          {/* Head outline */}
          <path
            d="M-25,-35 C-35,-35 -40,-25 -40,-15 L-40,10 C-40,25 -30,35 -15,35 L15,35 C30,35 40,25 40,10 L40,-15 C40,-25 35,-35 25,-35 Z"
            fill="url(#brainGradient)"
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="1"
            filter="url(#neonGlow)"
          >
            <animateTransform
              attributeName="transform"
              type="scale"
              values="1;1.05;1"
              dur="3s"
              repeatCount="indefinite"
            />
          </path>

          {/* Brain patterns/circuits */}
          <g stroke="url(#circuitGradient)" strokeWidth="1.5" fill="none" strokeLinecap="round">
            {/* Left brain hemisphere */}
            <path d="M-25,-20 Q-15,-15 -25,-5 Q-15,0 -25,10">
              <animate attributeName="stroke-opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite"/>
            </path>
            <path d="M-30,-10 Q-20,-5 -30,5">
              <animate attributeName="stroke-opacity" values="0.5;1;0.5" dur="2.5s" repeatCount="indefinite"/>
            </path>
            
            {/* Right brain hemisphere */}
            <path d="M25,-20 Q15,-15 25,-5 Q15,0 25,10">
              <animate attributeName="stroke-opacity" values="0.3;1;0.3" dur="2.2s" repeatCount="indefinite"/>
            </path>
            <path d="M30,-10 Q20,-5 30,5">
              <animate attributeName="stroke-opacity" values="0.5;1;0.5" dur="1.8s" repeatCount="indefinite"/>
            </path>
            
            {/* Central connections */}
            <path d="M-10,-25 L10,-25">
              <animate attributeName="stroke-opacity" values="0.2;0.8;0.2" dur="3s" repeatCount="indefinite"/>
            </path>
            <path d="M-5,-15 L5,-15">
              <animate attributeName="stroke-opacity" values="0.4;1;0.4" dur="2.8s" repeatCount="indefinite"/>
            </path>
            <path d="M-10,0 L10,0">
              <animate attributeName="stroke-opacity" values="0.3;0.9;0.3" dur="2.4s" repeatCount="indefinite"/>
            </path>
          </g>

          {/* AI Eyes */}
          <g>
            {/* Left eye */}
            <circle cx="-12" cy="-10" r="4" fill="#22d3ee" opacity="0.9">
              <animate attributeName="r" values="4;5;4" dur="3s" repeatCount="indefinite"/>
              <animate attributeName="opacity" values="0.9;1;0.9" dur="1.5s" repeatCount="indefinite"/>
            </circle>
            <circle cx="-12" cy="-10" r="2" fill="white">
              <animate attributeName="opacity" values="0.8;1;0.8" dur="1.5s" repeatCount="indefinite"/>
            </circle>
            
            {/* Right eye */}
            <circle cx="12" cy="-10" r="4" fill="#22d3ee" opacity="0.9">
              <animate attributeName="r" values="4;5;4" dur="3s" repeatCount="indefinite" begin="0.5s"/>
              <animate attributeName="opacity" values="0.9;1;0.9" dur="1.5s" repeatCount="indefinite" begin="0.5s"/>
            </circle>
            <circle cx="12" cy="-10" r="2" fill="white">
              <animate attributeName="opacity" values="0.8;1;0.8" dur="1.5s" repeatCount="indefinite" begin="0.5s"/>
            </circle>
          </g>

          {/* Neural network nodes */}
          <g fill="#a855f7">
            <circle cx="-20" cy="-25" r="1.5">
              <animate attributeName="opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite"/>
            </circle>
            <circle cx="20" cy="-25" r="1.5">
              <animate attributeName="opacity" values="0.5;1;0.5" dur="2.3s" repeatCount="indefinite"/>
            </circle>
            <circle cx="-25" cy="15" r="1.5">
              <animate attributeName="opacity" values="0.5;1;0.5" dur="1.8s" repeatCount="indefinite"/>
            </circle>
            <circle cx="25" cy="15" r="1.5">
              <animate attributeName="opacity" values="0.5;1;0.5" dur="2.1s" repeatCount="indefinite"/>
            </circle>
          </g>
        </g>

        {/* Floating particles around AI */}
        <g fill="#06b6d4" opacity="0.7">
          <circle cx="20" cy="25" r="1">
            <animateTransform 
              attributeName="transform" 
              type="translate" 
              values="0,0; 10,-5; 0,0" 
              dur="4s" 
              repeatCount="indefinite"
            />
            <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite"/>
          </circle>
          <circle cx="90" cy="40" r="1.5">
            <animateTransform 
              attributeName="transform" 
              type="translate" 
              values="0,0; -8,8; 0,0" 
              dur="5s" 
              repeatCount="indefinite"
            />
            <animate attributeName="opacity" values="0.4;1;0.4" dur="2.5s" repeatCount="indefinite"/>
          </circle>
          <circle cx="30" cy="90" r="1">
            <animateTransform 
              attributeName="transform" 
              type="translate" 
              values="0,0; 5,-10; 0,0" 
              dur="3.5s" 
              repeatCount="indefinite"
            />
            <animate attributeName="opacity" values="0.5;1;0.5" dur="1.8s" repeatCount="indefinite"/>
          </circle>
          <circle cx="85" cy="80" r="1.5">
            <animateTransform 
              attributeName="transform" 
              type="translate" 
              values="0,0; -12,-3; 0,0" 
              dur="4.5s" 
              repeatCount="indefinite"
            />
            <animate attributeName="opacity" values="0.3;1;0.3" dur="2.2s" repeatCount="indefinite"/>
          </circle>
        </g>

        {/* Data streams */}
        <g stroke="#ec4899" strokeWidth="0.5" fill="none" opacity="0.6">
          <path d="M10,10 Q30,20 50,10 Q70,0 90,10">
            <animate attributeName="stroke-dasharray" values="0,100;50,50;100,0" dur="3s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="3s" repeatCount="indefinite"/>
          </path>
          <path d="M10,110 Q30,100 50,110 Q70,120 90,110">
            <animate attributeName="stroke-dasharray" values="0,100;50,50;100,0" dur="3.5s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.4;0.9;0.4" dur="3.5s" repeatCount="indefinite"/>
          </path>
        </g>

        {/* Outer rotating ring */}
        <circle 
          cx="60" 
          cy="60" 
          r="50" 
          fill="none" 
          stroke="url(#circuitGradient)" 
          strokeWidth="1" 
          strokeDasharray="5,5"
          opacity="0.4"
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="0 60 60;360 60 60"
            dur="10s"
            repeatCount="indefinite"
          />
        </circle>
      </svg>

      {/* Additional CSS animation overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 rounded-full animate-spin-slow opacity-50"></div>
    </div>
  );
};

export default AnimatedAISvg;
