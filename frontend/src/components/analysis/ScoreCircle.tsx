import { cn } from '../../utils';
import { getScoreColor, getScoreBg } from '../../utils';

interface ScoreCircleProps {
  score: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  label?: string;
  showLabel?: boolean;
  strokeWidth?: number;
  className?: string;
}

const sizes = {
  sm: { size: 48, stroke: 4, font: 'text-xs' },
  md: { size: 72, stroke: 6, font: 'text-sm' },
  lg: { size: 100, stroke: 8, font: 'text-base' },
  xl: { size: 140, stroke: 10, font: 'text-lg' },
};

export function ScoreCircle({ 
  score, 
  size = 'md', 
  label, 
  showLabel = true, 
  strokeWidth, 
  className 
}: ScoreCircleProps) {
  const { size: circleSize, stroke: defaultStroke, font } = sizes[size];
  const stroke = strokeWidth || defaultStroke;
  const radius = (circleSize - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(100, score)) / 100;
  const strokeDashoffset = circumference * (1 - progress);
  
  const color = getScoreColor(score);
  const bgColor = getScoreBg(score);

  return (
    <div className={cn('flex flex-col items-center', className)}>
      <div className="relative" style={{ width: circleSize, height: circleSize }}>
        <svg width={circleSize} height={circleSize} className="transform -rotate-90">
          {/* Background circle */}
          <circle
            cx={circleSize / 2}
            cy={circleSize / 2}
            r={radius}
            fill="none"
            stroke="var(--tw-border-color)"
            strokeWidth={stroke}
            className="text-pulso-border"
          />
          {/* Progress circle */}
          <circle
            cx={circleSize / 2}
            cy={circleSize / 2}
            r={radius}
            fill="none"
            stroke={`hsl(${color === 'text-pulso-violet' ? '271 81% 56%' : color === 'text-pulso-lime' ? '101 78% 42%' : color === 'text-pulso-info' ? '199 89% 48%' : color === 'text-pulso-warning' ? '38 92% 50%' : '0 84% 60%'} / 0.3)`}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={circumference}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
            style={{
              stroke: `hsl(${color === 'text-pulso-violet' ? '271 81% 56%' : color === 'text-pulso-lime' ? '101 78% 42%' : color === 'text-pulso-info' ? '199 89% 48%' : color === 'text-pulso-warning' ? '38 92% 50%' : '0 84% 60%'})`,
              strokeDashoffset,
            }}
          />
        </svg>
        
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={cn(font, 'font-bold', color)}>
            {Math.round(score)}
          </span>
        </div>
      </div>
      
      {showLabel && label && (
        <span className={cn('mt-2 text-center text-sm text-pulso-textSecondary', font)}>
          {label}
        </span>
      )}
    </div>
  );
}

// Horizontal Score Bar for detailed breakdown
interface ScoreBarProps {
  score: number;
  label: string;
  showValue?: boolean;
  className?: string;
}

export function ScoreBar({ score, label, showValue = true, className }: ScoreBarProps) {
  const color = getScoreColor(score);
  const bgColor = getScoreBg(score);
  const clampedScore = Math.max(0, Math.min(100, score));

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-pulso-textPrimary">{label}</span>
        {showValue && <span className={cn('text-sm font-bold', color)}>{Math.round(clampedScore)}</span>}
      </div>
      <div className="h-2 bg-pulso-bgSecondary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{
            width: `${clampedScore}%`,
            background: `linear-gradient(90deg, ${getGradientColor(score)})`,
          }}
        />
      </div>
    </div>
  );
}

function getGradientColor(score: number): string {
  if (score >= 90) return 'var(--tw-gradient-from) #a855f7, var(--tw-gradient-to) #7e22ce';
  if (score >= 75) return 'var(--tw-gradient-from) #a3e635, var(--tw-gradient-to) #84cc16';
  if (score >= 60) return 'var(--tw-gradient-from) #3b82f6, var(--tw-gradient-to) #2563eb';
  if (score >= 40) return 'var(--tw-gradient-from) #f59e0b, var(--tw-gradient-to) #d97706';
  return 'var(--tw-gradient-from) #ef4444, var(--tw-gradient-to) #dc2626';
}

// Grid of score circles
interface ScoreGridProps {
  scores: { label: string; score: number; key: string }[];
  size?: 'sm' | 'md' | 'lg';
  columns?: number;
  className?: string;
}

export function ScoreGrid({ scores, size = 'md', columns = 3, className }: ScoreGridProps) {
  return (
    <div className={cn('grid gap-4', `grid-cols-${columns}`, className)}>
      {scores.map(({ label, score, key }) => (
        <ScoreCircle key={key} score={score} size={size} label={label} />
      ))}
    </div>
  );
}