import { cn } from '../../utils';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ComparisonPattern } from '../../types';
import { TrendingUp, Target, Bookmark, Users, Zap, Lightbulb, CheckCircle } from 'lucide-react';

interface ComparisonPatternsProps {
  patterns: ComparisonPattern[];
  className?: string;
}

export function ComparisonPatternsCard({ patterns, className }: ComparisonPatternsProps) {
  if (!patterns.length) return null;

  return (
    <Card variant="hover" className={className}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-pulso-violet/20 flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-pulso-violet" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-pulso-textPrimary">Patrones de alto rendimiento</h3>
            <p className="text-sm text-pulso-textSecondary">Similitud con vídeos que superan la media</p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {patterns.map((pattern, index) => (
          <PatternCard key={pattern.pattern_name} pattern={pattern} index={index} />
        ))}
      </CardContent>
    </Card>
  );
}

interface PatternCardProps {
  pattern: ComparisonPattern;
  index: number;
}

function PatternCard({ pattern, index }: PatternCardProps) {
  const getIcon = (name: string) => {
    const icons: Record<string, React.ComponentType<{ className?: string }>> = {
      gancho: Target,
      compartibilidad: Share2,
      guardable: Bookmark,
      historia: Users,
      educativo: Lightbulb,
      viral: Zap,
    };
    for (const [key, icon] of Object.entries(icons)) {
      if (pattern.pattern_name.toLowerCase().includes(key)) return icon;
    }
    return TrendingUp;
  };

  const Icon = getIcon(pattern.pattern_name);

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl border border-pulso-border hover:border-pulso-borderLight transition-colors">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-pulso-violet/20 flex items-center justify-center">
          <Icon className="w-6 h-6 text-pulso-violet" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-4 mb-2">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-pulso-textPrimary">{pattern.pattern_name}</h4>
              <Badge variant="violet">{Math.round(pattern.similarity_score)}% similitud</Badge>
            </div>
            <span className="text-sm text-pulso-textMuted">{pattern.reference_videos.toLocaleString()} vídeos referencia</span>
          </div>
          
          <p className="text-sm text-pulso-textSecondary mb-3">{pattern.description}</p>
          
          <div className="flex flex-wrap gap-2">
            {pattern.key_elements.map((element, i) => (
              <Badge key={i} variant="lime" className="text-xs">
                {element}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Comparison View for two analyses
interface ComparisonViewProps {
  analysis1: {
    id: string;
    video_id: string;
    overall_score: number;
    hook_score: number;
    retention_score: number;
    narrative_score: number;
    clarity_score: number;
    originality_score: number;
    emotional_score: number;
    shareability_score: number;
    audience_fit_score: number;
    recommendations: any[];
  };
  analysis2: {
    id: string;
    video_id: string;
    overall_score: number;
    hook_score: number;
    retention_score: number;
    narrative_score: number;
    clarity_score: number;
    originality_score: number;
    emotional_score: number;
    shareability_score: number;
    audience_fit_score: number;
    recommendations: any[];
  };
  className?: string;
}

export function ComparisonView({ analysis1, analysis2, className }: ComparisonViewProps) {
  const metrics = [
    { key: 'overall_score', label: 'Puntuación global', weight: 1 },
    { key: 'hook_score', label: 'Gancho', weight: 1 },
    { key: 'retention_score', label: 'Retención', weight: 1 },
    { key: 'narrative_score', label: 'Narrativa', weight: 1 },
    { key: 'clarity_score', label: 'Claridad', weight: 1 },
    { key: 'originality_score', label: 'Originalidad', weight: 1 },
    { key: 'emotional_score', label: 'Emoción', weight: 1 },
    { key: 'shareability_score', label: 'Compartibilidad', weight: 1 },
    { key: 'audience_fit_score', label: 'Ajuste audiencia', weight: 1 },
  ];

  return (
    <div className={cn('space-y-6', className)}>
      {/* Header */}
      <div className="grid grid-cols-2 gap-4">
        <ComparisonHeader analysis={analysis1} label="Vídeo 1" />
        <ComparisonHeader analysis={analysis2} label="Vídeo 2" />
      </div>

      {/* Metrics Comparison */}
      <Card variant="hover">
        <CardHeader>
          <h3 className="text-lg font-semibold text-pulso-textPrimary">Comparación de métricas</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {metrics.map((metric) => {
              const v1 = analysis1[metric.key as keyof typeof analysis1] as number;
              const v2 = analysis2[metric.key as keyof typeof analysis2] as number;
              const diff = v1 - v2;
              const winner = diff > 0 ? 1 : diff < 0 ? 2 : 0;
              
              return (
                <div key={metric.key} className="p-3 bg-pulso-bgSecondary rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-pulso-textPrimary">{metric.label}</span>
                    <span className={cn('text-sm font-bold', diff > 0 ? 'text-pulso-lime' : diff < 0 ? 'text-pulso-violet' : 'text-pulso-textMuted')}>
                      {diff > 0 ? `+${diff.toFixed(1)}` : diff < 0 ? `${diff.toFixed(1)}` : 'Empate'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <MetricBar value={v1} winner={winner === 1} label="Vídeo 1" />
                    <div className="flex items-center justify-center text-pulso-textMuted">
                      <span className="text-xs">{Math.abs(diff).toFixed(1)}</span>
                    </div>
                    <MetricBar value={v2} winner={winner === 2} label="Vídeo 2" />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recommendations Comparison */}
      <Card variant="hover">
        <CardHeader>
          <h3 className="text-lg font-semibold text-pulso-textPrimary">Recomendaciones comparadas</h3>
        </CardHeader>
        <CardContent>
          <RecommendationsComparison 
            recs1={analysis1.recommendations} 
            recs2={analysis2.recommendations} 
          />
        </CardContent>
      </Card>
    </div>
  );
}

function ComparisonHeader({ analysis, label }: { analysis: any; label: string }) {
  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl text-center">
      <p className="text-sm text-pulso-textMuted mb-1">{label}</p>
      <p className="text-3xl font-bold text-pulso-lime">{Math.round(analysis.overall_score)}</p>
      <p className="text-xs text-pulso-textMuted mt-1">ID: {analysis.id.slice(0, 8)}...</p>
    </div>
  );
}

function MetricBar({ value, winner, label }: { value: number; winner: boolean; label: string }) {
  return (
    <div className="text-center">
      <div className="h-2 bg-pulso-border rounded-full overflow-hidden mb-1">
        <div
          className={cn('h-full rounded-full transition-all', winner ? 'bg-pulso-lime' : 'bg-pulso-violet/50')}
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </div>
      <p className="text-xs text-pulso-textMuted">{label}</p>
      <p className={cn('text-sm font-bold', winner ? 'text-pulso-lime' : 'text-pulso-violet')}>{Math.round(value)}</p>
    </div>
  );
}

function RecommendationsComparison({ recs1, recs2 }: { recs1: any[]; recs2: any[] }) {
  const allIds = new Set([...recs1.map(r => r.id), ...recs2.map(r => r.id)]);
  
  return (
    <div className="space-y-3">
      {Array.from(allIds).map((id) => {
        const r1 = recs1.find(r => r.id === id);
        const r2 = recs2.find(r => r.id === id);
        const inBoth = r1 && r2;
        const onlyIn1 = r1 && !r2;
        const onlyIn2 = r2 && !r1;
        
        return (
          <div key={id} className="p-3 bg-pulso-bgSecondary rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-medium text-pulso-textPrimary capitalize">{id.replace('_', ' ')}</span>
              {inBoth && <Badge variant="success" size="sm">En ambos</Badge>}
              {onlyIn1 && <Badge variant="lime" size="sm">Solo vídeo 1</Badge>}
              {onlyIn2 && <Badge variant="violet" size="sm">Solo vídeo 2</Badge>}
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-pulso-textMuted">Vídeo 1</p>
                <p className={cn('font-medium', r1 ? 'text-pulso-textPrimary' : 'text-pulso-textMuted')}>
                  {r1 ? r1.problem : 'No detectado'}
                </p>
              </div>
              <div>
                <p className="text-pulso-textMuted">Vídeo 2</p>
                <p className={cn('font-medium', r2 ? 'text-pulso-textPrimary' : 'text-pulso-textMuted')}>
                  {r2 ? r2.problem : 'No detectado'}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}