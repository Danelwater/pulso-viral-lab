import { cn } from '../../utils';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { EngagementAnalysis } from '../../types';
import { MessageCircle, Share2, Bookmark, Heart, Users, Brain, Lightbulb, CheckCircle, AlertTriangle } from 'lucide-react';

const engagementMetrics = [
  { key: 'comment_potential', label: 'Comentarios', icon: MessageCircle, color: 'info', description: 'Probabilidad de generar conversación' },
  { key: 'share_potential', label: 'Compartidos', icon: Share2, color: 'violet', description: 'Potencial viral orgánico' },
  { key: 'save_potential', label: 'Guardados', icon: Bookmark, color: 'lime', description: 'Valor de referencia a largo plazo' },
  { key: 'reaction_potential', label: 'Reacciones', icon: Heart, color: 'warning', description: 'Impacto emocional inmediato' },
  { key: 'debate_potential', label: 'Debate', icon: Users, color: 'error', description: 'Capacidad de polarizar opiniones' },
  { key: 'identification_potential', label: 'Identificación', icon: Brain, color: 'violet', description: '"Esto soy yo" factor' },
] as const;

interface EngagementAnalysisProps {
  analysis: EngagementAnalysis;
  className?: string;
}

export function EngagementAnalysisCard({ analysis, className }: EngagementAnalysisProps) {
  return (
    <Card variant="hover" className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-pulso-violet/20 flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-pulso-violet" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-pulso-textPrimary">Capacidad de Interacción</h3>
              <p className="text-sm text-pulso-textSecondary">Potencial para generar engagement orgánico</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {analysis.explicit_cta && (
              <Badge variant="info">CTA explícito</Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {engagementMetrics.map(({ key, label, icon: Icon, color, description }) => (
            <EngagementMetricCard
              key={key}
              label={label}
              score={analysis[key as keyof EngagementAnalysis] as number}
              icon={Icon}
              color={color}
              description={description}
            />
          ))}
        </div>

        {/* Triggers */}
        {analysis.genuine_conversation_triggers.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-pulso-textSecondary flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-pulso-lime" />
              Disparadores de conversación detectados
            </h4>
            <div className="flex flex-wrap gap-2">
              {analysis.genuine_conversation_triggers.map((trigger, index) => (
                <Badge key={index} variant="lime" className="text-xs">
                  {trigger}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Insights */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <EngagementInsight
            title="Viralidad orgánica"
            score={(analysis.share_potential + analysis.save_potential) / 2}
            description="Compartidos + Guardados = señal algorítmica fuerte"
            positive={(analysis.share_potential + analysis.save_potential) / 2 > 50}
          />
          <EngagementInsight
            title="Comunidad activa"
            score={(analysis.comment_potential + analysis.debate_potential + analysis.identification_potential) / 3}
            description="Comentarios + Debate + Identificación = comunidad"
            positive={(analysis.comment_potential + analysis.debate_potential + analysis.identification_potential) / 3 > 50}
          />
        </div>

        {/* Recommendations based on engagement */}
        <div className="p-4 bg-pulso-bgSecondary rounded-xl border border-pulso-border">
          <h4 className="text-sm font-medium text-pulso-textSecondary mb-3">Claves para mejorar engagement</h4>
          <ul className="space-y-2">
            {analysis.comment_potential < 40 && (
              <li className="text-sm text-pulso-textSecondary flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-pulso-warning flex-shrink-0" />
                Añade una pregunta genuina al final para invitar comentarios
              </li>
            )}
            {analysis.share_potential < 40 && (
              <li className="text-sm text-pulso-textSecondary flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-pulso-warning flex-shrink-0" />
                Crea contenido identificable o útil para compartir
              </li>
            )}
            {analysis.save_potential < 40 && (
              <li className="text-sm text-pulso-textSecondary flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-pulso-warning flex-shrink-0" />
                Formato lista/pasos o datos sorprendentes para guardados
              </li>
            )}
            {analysis.comment_potential >= 40 && analysis.share_potential >= 40 && analysis.save_potential >= 40 && (
              <li className="text-sm text-pulso-success flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                Excelente potencial de engagement en todas las métricas
              </li>
            )}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

interface EngagementMetricCardProps {
  label: string;
  score: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'lime' | 'violet' | 'warning' | 'success' | 'error' | 'info';
  description: string;
}

function EngagementMetricCard({ label, score, icon: Icon, color, description }: EngagementMetricCardProps) {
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

  const clampedScore = Math.max(0, Math.min(100, score));

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl">
      <div className="flex items-start gap-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', bgMap[color])}>
          <Icon className={cn('w-5 h-5', colorMap[color])} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-pulso-textPrimary">{label}</span>
            <span className={cn('text-lg font-bold', colorMap[color])}>{Math.round(clampedScore)}</span>
          </div>
          <div className="h-2 bg-pulso-border rounded-full overflow-hidden mt-1">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${clampedScore}%`, backgroundColor: `var(--tw-gradient-from)` }}
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-pulso-textMuted mt-2">{description}</p>
    </div>
  );
}

interface EngagementInsightProps {
  title: string;
  score: number;
  description: string;
  positive: boolean;
}

function EngagementInsight({ title, score, description, positive }: EngagementInsightProps) {
  return (
    <div className={cn('p-4 rounded-xl', positive ? 'bg-pulso-success/10 border border-pulso-success/20' : 'bg-pulso-warning/10 border border-pulso-warning/20')}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-pulso-textPrimary">{title}</span>
        <span className={cn('text-lg font-bold', positive ? 'text-pulso-success' : 'text-pulso-warning')}>
          {Math.round(score)}
        </span>
      </div>
      <p className="text-sm text-pulso-textSecondary">{description}</p>
    </div>
  );
}