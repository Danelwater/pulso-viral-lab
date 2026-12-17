import { cn } from '../../utils';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { RetentionAnalysis } from '../../types';
import { Timer, RotateCcw, TrendingUp, Flag, TrendingDown, MinusCircle, Activity } from 'lucide-react';

interface RetentionAnalysisProps {
  analysis: RetentionAnalysis;
  className?: string;
}

export function RetentionAnalysisCard({ analysis, className }: RetentionAnalysisProps) {
  return (
    <Card variant="hover" className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-pulso-lime/20 flex items-center justify-center">
              <Activity className="w-6 h-6 text-pulso-lime" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-pulso-textPrimary">Análisis de Retención</h3>
              <p className="text-sm text-pulso-textSecondary">Capacidad de mantener al espectador</p>
            </div>
          </div>
          <Badge variant="lime">
            {Math.round(analysis.narrative_progression_score)}/100 Narrativa
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            label="Velocidad intro"
            value={analysis.intro_speed_score}
            icon={Timer}
            color="lime"
            description="Qué tan rápido llega al contenido"
          />
          <MetricCard
            label="Repetición"
            value={100 - analysis.repetition_score}
            icon={RotateCcw}
            color={analysis.repetition_score > 60 ? 'error' : 'lime'}
            invert
            description="Contenido único vs repetido"
          />
          <MetricCard
            label="Progresión"
            value={analysis.narrative_progression_score}
            icon={TrendingUp}
            color="violet"
            description="Estructura narrativa coherente"
          />
          <MetricCard
            label="Payoff final"
            value={analysis.payoff_score}
            icon={Flag}
            color={analysis.payoff_score > 50 ? 'success' : 'warning'}
            description="Resolución satisfactoria"
          />
        </div>

        {/* Retention Curve */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-pulso-textSecondary">Curva estimada de retención</h4>
          <RetentionCurve data={analysis.estimated_retention_curve} />
        </div>

        {/* Dead Zones */}
        {analysis.dead_zones.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-pulso-textSecondary flex items-center gap-2">
              <Flag className="w-4 h-4 text-pulso-warning" />
              Zonas de riesgo detectadas ({analysis.dead_zones.length})
            </h4>
            <div className="space-y-2">
              {analysis.dead_zones.map((zone, index) => (
                <DeadZoneCard key={index} zone={zone} index={index} />
              ))}
            </div>
          </div>
        )}

        {/* Anticipation & Rhythm */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <DetailCard
            title="Anticipación generada"
            score={analysis.anticipation_score}
            icon={TrendingUp}
            color="info"
            description="¿Crea expectativa por lo que viene?"
            items={analysis.anticipation_score > 40 ? [
              'Plantea preguntas que se responden después',
              'Anuncia contenido futuro',
              'Crea curiosidad progresiva'
            ] : [
              'No anuncia qué viene después',
              'Falta de "teasers" internos',
              'Estructura plana sin picos'
            ]}
          />
          <DetailCard
            title="Cambios de ritmo"
            score={Math.min(100, analysis.rhythm_changes * 15)}
            icon={Activity}
            color="violet"
            description="Variedad en el ritmo narrativo"
            items={analysis.rhythm_changes > 3 ? [
              'Buena variedad de planos y ritmos',
              'Alternancia acción/reposo',
              'Momentos de tensión y liberación'
            ] : [
              'Ritmo monótono',
              'Pocos cambios de plano',
              'Falta de dinamismo visual'
            ]}
          />
        </div>
      </CardContent>
    </Card>
  );
}

interface MetricCardProps {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'lime' | 'violet' | 'warning' | 'success' | 'error' | 'info';
  invert?: boolean;
  description?: string;
}

function MetricCard({ label, value, icon: Icon, color, invert, description }: MetricCardProps) {
  const colorMap = {
    lime: 'text-pulso-lime',
    violet: 'text-pulso-violet',
    warning: 'text-pulso-warning',
    success: 'text-pulso-success',
    error: 'text-pulso-error',
    info: 'text-pulso-info',
  };
  const bgMap = {
    lime: 'bg-pulso-lime/20',
    violet: 'bg-pulso-violet/20',
    warning: 'bg-pulso-warning/20',
    success: 'bg-pulso-success/20',
    error: 'bg-pulso-error/20',
    info: 'bg-pulso-info/20',
  };

  const displayValue = invert ? 100 - value : value;
  const clampedValue = Math.max(0, Math.min(100, displayValue));

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl">
      <div className="flex items-center justify-between mb-2">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', bgMap[color])}>
          <Icon className={cn('w-5 h-5', colorMap[color])} />
        </div>
        <span className={cn('text-xl font-bold', colorMap[color])}>{Math.round(clampedValue)}</span>
      </div>
      <p className="text-sm font-medium text-pulso-textPrimary">{label}</p>
      {description && <p className="text-xs text-pulso-textMuted mt-1">{description}</p>}
    </div>
  );
}

interface RetentionCurveProps {
  data: number[];
}

function RetentionCurve({ data }: RetentionCurveProps) {
  const points = data.map((value, index) => {
    const x = (index / Math.max(1, data.length - 1)) * 100;
    const y = 100 - value; // Invert for SVG coordinates
    return `${x},${y}`;
  }).join(' ');

  const areaPoints = [
    '0,100',
    ...points.split(' '),
    '100,100',
  ].join(' ');

  return (
    <div className="relative h-32 bg-pulso-bgSecondary rounded-xl p-2">
      <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="retentionGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a3e635" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        {/* Area */}
        <polygon points={areaPoints} fill="url(#retentionGradient)" />
        {/* Line */}
        <polyline 
          points={points} 
          fill="none" 
          stroke="url(#retentionGradient)" 
          strokeWidth="2" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        />
        {/* Points */}
        {data.map((value, index) => {
          const x = (index / Math.max(1, data.length - 1)) * 100;
          const y = 100 - value;
          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r="3"
              fill="#a3e635"
              stroke="#0a0f1a"
              strokeWidth="2"
            />
          );
        })}
        {/* Grid lines */}
        <g stroke="#2d3a50" strokeWidth="0.5">
          <line x1="0" y1="25" x2="100" y2="25" />
          <line x1="0" y1="50" x2="100" y2="50" />
          <line x1="0" y1="75" x2="100" y2="75" />
        </g>
      </svg>
      <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-pulso-textMuted px-2">
        <span>0%</span>
        <span>25%</span>
        <span>50%</span>
        <span>75%</span>
        <span>100%</span>
      </div>
      <div className="absolute top-0 left-0 right-0 flex justify-between text-xs text-pulso-textMuted px-2">
        <span>100%</span>
        <span>75%</span>
        <span>50%</span>
        <span>25%</span>
        <span>0%</span>
      </div>
    </div>
  );
}

interface DeadZoneCardProps {
  zone: { start: number; end: number; reason: string };
  index: number;
}

function DeadZoneCard({ zone, index }: DeadZoneCardProps) {
  return (
    <div className="p-3 bg-pulso-error/10 border border-pulso-error/20 rounded-xl flex items-start gap-3">
      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-pulso-error/20 flex items-center justify-center">
        <span className="text-xs font-bold text-pulso-error">{index + 1}</span>
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-pulso-error">{zone.reason}</p>
        <p className="text-xs text-pulso-textMuted mt-0.5">
          {zone.start.toFixed(1)}s - {zone.end.toFixed(1)}s
        </p>
      </div>
      <MinusCircle className="w-5 h-5 text-pulso-error/50 flex-shrink-0" />
    </div>
  );
}

interface DetailCardProps {
  title: string;
  score: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'lime' | 'violet' | 'warning' | 'success' | 'error' | 'info';
  description: string;
  items: string[];
}

function DetailCard({ title, score, icon: Icon, color, description, items }: DetailCardProps) {
  const colorMap = {
    lime: 'text-pulso-lime',
    violet: 'text-pulso-violet',
    warning: 'text-pulso-warning',
    success: 'text-pulso-success',
    error: 'text-pulso-error',
    info: 'text-pulso-info',
  };
  const bgMap = {
    lime: 'bg-pulso-lime/20',
    violet: 'bg-pulso-violet/20',
    warning: 'bg-pulso-warning/20',
    success: 'bg-pulso-success/20',
    error: 'bg-pulso-error/20',
    info: 'bg-pulso-info/20',
  };

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl">
      <div className="flex items-center gap-2 mb-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', bgMap[color])}>
          <Icon className={cn('w-5 h-5', colorMap[color])} />
        </div>
        <div>
          <p className="font-medium text-pulso-textPrimary">{title}</p>
          <p className="text-xs text-pulso-textMuted">{description}</p>
        </div>
      </div>
      <div className="h-2 bg-pulso-border rounded-full overflow-hidden mb-3">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, score)}%`, backgroundColor: `var(--tw-gradient-from)` }}
        />
      </div>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-xs text-pulso-textSecondary flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-pulso-border" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}