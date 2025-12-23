import React from 'react';
import { LucideIcon, ArrowRight } from 'lucide-react';
import { GlowingCard, PulsingDot } from '@/components/ReactBitsAnimations';

interface EnhancedFeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  features: string[];
  onNavigate?: () => void;
  buttonText?: string;
  theme: 'blue' | 'purple' | 'emerald' | 'orange' | 'pink' | 'gradient';
  category?: string;
}

const themeConfigs = {
  blue: {
    colors: {
      icon: 'text-blue-500',
      iconBg: 'bg-blue-500/10',
      pingBg: 'bg-blue-500/20',
      button: 'bg-blue-500 hover:bg-blue-600',
      dot: 'blue' as const,
    },
    gradient: 'from-blue-500/5 to-blue-600/5',
  },
  purple: {
    colors: {
      icon: 'text-purple-500',
      iconBg: 'bg-purple-500/10',
      pingBg: 'bg-purple-500/20',
      button: 'bg-purple-500 hover:bg-purple-600',
      dot: 'purple' as const,
    },
    gradient: 'from-purple-500/5 to-purple-600/5',
  },
  emerald: {
    colors: {
      icon: 'text-emerald-500',
      iconBg: 'bg-emerald-500/10',
      pingBg: 'bg-emerald-500/20',
      button: 'bg-emerald-500 hover:bg-emerald-600',
      dot: 'emerald' as const,
    },
    gradient: 'from-emerald-500/5 to-emerald-600/5',
  },
  orange: {
    colors: {
      icon: 'text-orange-500',
      iconBg: 'bg-orange-500/10',
      pingBg: 'bg-orange-500/20',
      button: 'bg-orange-500 hover:bg-orange-600',
      dot: 'orange' as const,
    },
    gradient: 'from-orange-500/5 to-orange-600/5',
  },
  pink: {
    colors: {
      icon: 'text-pink-500',
      iconBg: 'bg-pink-500/10',
      pingBg: 'bg-pink-500/20',
      button: 'bg-pink-500 hover:bg-pink-600',
      dot: 'pink' as const,
    },
    gradient: 'from-pink-500/5 to-pink-600/5',
  },
  gradient: {
    colors: {
      icon: 'text-purple-500',
      iconBg: 'bg-purple-500/10',
      pingBg: 'bg-purple-500/20',
      button: 'bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 hover:from-purple-600 hover:via-pink-600 hover:to-blue-600',
      dot: 'purple' as const,
    },
    gradient: 'from-purple-500/5 via-pink-500/5 to-blue-500/5',
  },
};

export const EnhancedFeatureCard: React.FC<EnhancedFeatureCardProps> = ({
  icon: Icon,
  title,
  description,
  features,
  onNavigate,
  buttonText = "Explore",
  theme,
  category,
}) => {
  const config = themeConfigs[theme];

  return (
    <GlowingCard className="group h-full" glowColor={theme === 'gradient' ? 'purple' : theme}>
      <div className="relative overflow-hidden rounded-2xl border border-gray-200/80 dark:border-gray-800/80 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl h-full transition-all duration-500 hover:shadow-2xl hover:border-gray-300/80 dark:hover:border-gray-700/80 hover:-translate-y-1">
        
        {/* Gradient Background Effect */}
        <div className={`absolute inset-0 bg-gradient-to-br ${config.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
        
        {/* Content */}
        <div className="relative z-10 p-8 h-full flex flex-col">
          
          {/* Category Badge */}
          {category && (
            <div className="absolute top-4 right-4 px-3 py-1 bg-gray-100/80 dark:bg-gray-800/80 rounded-full text-xs font-medium text-gray-600 dark:text-gray-400 backdrop-blur-sm">
              {category}
            </div>
          )}

          {/* Icon and Title Section */}
          <div className="flex items-start gap-4 mb-6">
            <div className={`p-4 ${config.colors.iconBg} rounded-2xl relative group-hover:scale-110 transition-transform duration-300`}>
              <Icon className={`h-8 w-8 ${config.colors.icon}`} />
              <div className={`absolute inset-0 ${config.colors.pingBg} rounded-2xl animate-ping opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-blue-500 group-hover:to-purple-600 transition-all duration-300">
                {title}
              </h3>
              <div className="flex items-center gap-2">
                <PulsingDot color={config.colors.dot} size="sm" />
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  {category || 'Platform Feature'}
                </span>
              </div>
            </div>
          </div>

          {/* Description */}
          <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-6 flex-grow">
            {description}
          </p>

          {/* Features List */}
          <div className="space-y-3 mb-8">
            {features.map((feature, index) => (
              <div key={index} className="flex items-center gap-3 group-hover:translate-x-1 transition-transform duration-300" style={{transitionDelay: `${index * 50}ms`}}>
                <div className={`w-1.5 h-1.5 rounded-full ${config.colors.icon.replace('text-', 'bg-')}`} />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {feature}
                </span>
              </div>
            ))}
          </div>

          {/* Action Button */}
          {onNavigate && (
            <button 
              onClick={onNavigate}
              className={`inline-flex items-center justify-center gap-2 ${config.colors.button} px-6 py-3 rounded-xl font-semibold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl w-full group-hover:shadow-2xl`}
              style={{ color: 'white !important' }}
            >
              <span style={{ color: 'white !important' }}>{buttonText}</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-300" style={{ color: 'white !important' }} />
            </button>
          )}
        </div>

        {/* Decorative Elements */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-white/10 to-transparent rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-gray-900/5 to-transparent rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      </div>
    </GlowingCard>
  );
};
