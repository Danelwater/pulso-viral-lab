import { cn } from '../../utils';
import { getScoreColor, getScoreBg } from '../../utils';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { HookAnalysis } from '../../types';
import { Target, Zap, HelpCircle, Gift, AlertTriangle, Eye, Play, Brain, TrendingUp } from 'lucide-react';

const hookTypeConfig = {
  curiosity: { label: 'Curiosidad', icon: HelpCircle, color: 'text-pulso-violet', bg: 'bg-pulso-violet/20' },
  surprise: { label: 'Sorpresa', icon: Zap, color: 'text-pulso-warning', bg: 'bg-pulso-warning/20' },
  question: { label: 'Pregunta', icon: HelpCircle, color: 'text-pulso-info', bg: 'bg-pulso-info/20' },
  promise: { label: 'Promesa', icon: Gift, color: 'text-pulso-lime', bg: 'bg-pulso-lime/20' },
  conflict: { label: 'Conflicto', icon: AlertTriangle, color: 'text-pulso-error', bg: 'bg-pulso-error/20' },
  visual_impact: { label: 'Impacto visual', icon: Eye, color: 'text-pulso-violet', bg: 'bg-pulso-violet/20' },
  story: { label: 'Historia', icon: Play, color: 'text-pulso-info', bg: 'bg-pulso-info/20' },
  none: { label: 'Sin gancho claro', icon: Target, color: 'text-pulso-textMuted', bg: 'bg-pulso-border/20' },
};

interface HookAnalysisProps {
  analysis: HookAnalysis;
  className?: string;
}

export function HookAnalysisCard({ analysis, className }: HookAnalysisProps) {
  const hookType = analysis.hook_type || 'none';
  const config = hookTypeConfig[hookType];

  return (
    <Card variant="hover" className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', config.bg)}>
              <config.icon className={cn('w-6 h-6', config.color)} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-pulso-textPrimary">Análisis del Gancho</h3>
              <p className="text-sm text-pulso-textSecondary">Primeros 3 segundos críticos</p>
            </div>
          </div>
          <Badge variant={hookType === 'none' ? 'default' : 'lime'}>
            {config.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Main Score */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <ScoreMetric 
            label="Fuerza del gancho" 
            value={analysis.hook_strength} 
            icon={Target}
            color="lime"
          />
          <ScoreMetric 
            label="Impacto visual" 
            value={analysis.visual_hook_score} 
            icon={Eye}
            color="violet"
          />
          <ScoreMetric 
            label="Impacto audio" 
            value={analysis.audio_hook_score} 
            icon={Zap}
            color="warning"
          />
          <ScoreMetric 
            label="Cumple promesa" 
            value={analysis.delivers_on_promise ? 100 : 0} 
            icon={analysis.delivers_on_promise ? CheckCircle : AlertTriangle}
            color={analysis.delivers_on_promise ? 'success' : 'error'}
            isBoolean
          />
        </div>

        {/* Hook Type Scores */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-pulso-textSecondary">Desglose por tipo</h4>
          <div className="grid grid-cols-3 gap-3">
            <HookTypeScore 
              label="Curiosidad" 
              score={analysis.curiosity_score} 
              icon={HelpCircle}
              color="violet"
              active={hookType === 'curiosity'}
            />
            <HookTypeScore 
              label="Sorpresa" 
              score={analysis.surprise_score} 
              icon={Zap}
              color="warning"
              active={hookType === 'surprise'}
            />
            <HookTypeScore 
              label="Promesa" 
              score={analysis.promise_score} 
              icon={Gift}
              color="lime"
              active={hookType === 'promise'}
            />
          </div>
        </div>

        {/* First Words */}
        {(analysis.first_words || analysis.first_sentence) && (
          <div className="p-4 bg-pulso-bgSecondary rounded-xl border border-pulso-border">
            <h4 className="text-sm font-medium text-pulso-textSecondary mb-2">Primeras palabras detectadas</h4>
            {analysis.first_sentence && (
              <p className="text-pulso-textPrimary italic">"{analysis.first_sentence}"</p>
            )}
            {analysis.first_words && !analysis.first_sentence && (
              <p className="text-pulso-textPrimary font-mono text-sm">{analysis.first_words}</p>
            )}
          </div>
        )}

        {/* Insights */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <InsightCard
            title="Fortaleza del gancho"
            value={`${Math.round(analysis.hook_strength)}/100`}
            description={analysis.hook_strength >= 70 
              ? 'Gancho fuerte que capta la atención inmediata' 
              : analysis.hook_strength >= 40 
                ? 'Gancho moderado, podría mejorarse' 
                : 'Gancho débil, necesita trabajo urgente'}
            icon={TrendingUp}
            positive={analysis.hook_strength >= 60}
          />
          <InsightCard
            title="Primer frame"
            value={`${Math.round(analysis.first_frame_impact)}/100`}
            description={analysis.first_frame_impact >= 60
              ? 'Cambio visual inmediato en el primer segundo'
              : 'Inicio estático, pierde atención'}
            icon={Play}
            positive={analysis.first_frame_impact >= 50}
          />
        </div>
      </CardContent>
    </Card>
  );
}

interface ScoreMetricProps {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'lime' | 'violet' | 'warning' | 'success' | 'error';
  isBoolean?: boolean;
}

function ScoreMetric({ label, value, icon: Icon, color, isBoolean }: ScoreMetricProps) {
  const colorMap = {
    lime: 'text-pulso-lime',
    violet: 'text-pulso-violet',
    warning: 'text-pulso-warning',
    success: 'text-pulso-success',
    error: 'text-pulso-error',
  };
  const bgMap = {
    lime: 'bg-pulso-lime/20',
    violet: 'bg-pulso-violet/20',
    warning: 'bg-pulso-warning/20',
    success: 'bg-pulso-success/20',
    error: 'bg-pulso-error/20',
  };

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl text-center">
      <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-2', bgMap[color])}>
        <Icon className={cn('w-6 h-6', colorMap[color])} />
      </div>
      <p className={cn('text-2xl font-bold', colorMap[color])}>
        {isBoolean ? (value ? '✓' : '✗') : Math.round(value)}
      </p>
      <p className="text-xs text-pulso-textMuted mt-1">{label}</p>
    </div>
  );
}

interface HookTypeScoreProps {
  label: string;
  score: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'violet' | 'warning' | 'lime';
  active: boolean;
}

function HookTypeScore({ label, score, icon: Icon, color, active }: HookTypeScoreProps) {
  const colorMap = {
    violet: 'text-pulso-violet',
    warning: 'text-pulso-warning',
    lime: 'text-pulso-lime',
  };
  const bgMap = {
    violet: 'bg-pulso-violet/20',
    warning: 'bg-pulso-warning/20',
    lime: 'bg-pulso-lime/20',
  };

  return (
    <div className={cn('p-3 rounded-xl text-center transition-all', active ? 'ring-2 ring-pulso-lime' : '', bgMap[color])}>
      <div className="flex items-center justify-center gap-1 mb-1">
        <Icon className={cn('w-4 h-4', colorMap[color])} />
        <span className="text-sm font-medium text-pulso-textPrimary">{label}</span>
      </div>
      <div className="h-2 bg-pulso-bgSecondary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.min(100, score)}%`, backgroundColor: `var(--tw-gradient-from)` }}
        />
      </div>
      <p className={cn('text-xl font-bold mt-1', colorMap[color])}>{Math.round(score)}</p>
    </div>
  );
}

interface InsightCardProps {
  title: string;
  value: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  positive: boolean;
}

function InsightCard({ title, value, description, icon: Icon, positive }: InsightCardProps) {
  return (
    <div className={cn('p-4 rounded-xl', positive ? 'bg-pulso-success/10 border border-pulso-success/20' : 'bg-pulso-error/10 border border-pulso-error/20')}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={cn('w-5 h-5', positive ? 'text-pulso-success' : 'text-pulso-error')} />
        <span className="font-medium text-pulso-textPrimary">{title}</span>
      </div>
      <p className="text-lg font-bold text-pulso-textPrimary">{value}</p>
      <p className="text-sm text-pulso-textSecondary mt-1">{description}</p>
    </div>
  );
}

// Import CheckCircle for boolean metric
import { CheckCircle } from 'lucide-react';