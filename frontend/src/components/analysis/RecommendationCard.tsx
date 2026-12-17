import { cn } from '../../utils';
import { getPriorityColor, getCategoryIcon } from '../../utils';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Recommendation } from '../../types';
import { Target, Timer, MessageCircle, Settings, FileText, AlertTriangle, Lightbulb, CheckCircle } from 'lucide-react';

const categoryIcons = {
  hook: Target,
  retention: Timer,
  engagement: MessageCircle,
  technical: Settings,
  content: FileText,
};

const priorityIcons = {
  high: AlertTriangle,
  medium: Lightbulb,
  low: CheckCircle,
};

interface RecommendationCardProps {
  recommendation: Recommendation;
  index?: number;
  compact?: boolean;
  onDismiss?: () => void;
  className?: string;
}

export function RecommendationCard({
  recommendation,
  index,
  compact = false,
  onDismiss,
  className,
}: RecommendationCardProps) {
  const CategoryIcon = categoryIcons[recommendation.category] || FileText;
  const PriorityIcon = priorityIcons[recommendation.priority] || Lightbulb;
  const priorityStyle = getPriorityColor(recommendation.priority);

  if (compact) {
    return (
      <Card 
        variant="hover" 
        padding="sm" 
        className={cn('border-l-4', `border-l-${recommendation.priority === 'high' ? 'pulso-error' : recommendation.priority === 'medium' ? 'pulso-warning' : 'pulso-info'}`, className)}
      >
        <div className="flex items-start gap-3">
          <div className={cn('flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', priorityStyle.replace('text-', 'bg-').replace('border-', 'border-'))}>
            <PriorityIcon className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <CategoryIcon className="w-4 h-4 text-pulso-textMuted" />
              <span className="text-sm font-medium text-pulso-textPrimary">{recommendation.problem}</span>
              <Badge variant={recommendation.priority === 'high' ? 'error' : recommendation.priority === 'medium' ? 'warning' : 'info'} size="sm">
                {recommendation.priority}
              </Badge>
            </div>
            <p className="text-sm text-pulso-textSecondary mt-1 line-clamp-2">{recommendation.solution}</p>
          </div>
          {onDismiss && (
            <button onClick={onDismiss} className="text-pulso-textMuted hover:text-pulso-error p-1" aria-label="Descartar">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card 
      variant="hover" 
      className={cn('border-l-4', `border-l-${recommendation.priority === 'high' ? 'pulso-error' : recommendation.priority === 'medium' ? 'pulso-warning' : 'pulso-info'}`, className)}
    >
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className={cn('flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center', priorityStyle.replace('text-', 'bg-').replace('border-', 'border-'))}>
            <PriorityIcon className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <CategoryIcon className="w-5 h-5 text-pulso-textMuted" />
              <h4 className="text-base font-semibold text-pulso-textPrimary">{recommendation.problem}</h4>
              <Badge variant={recommendation.priority === 'high' ? 'error' : recommendation.priority === 'medium' ? 'warning' : 'info'}>
                {recommendation.priority === 'high' ? 'Alta prioridad' : recommendation.priority === 'medium' ? 'Media prioridad' : 'Baja prioridad'}
              </Badge>
            </div>
          </div>
          {onDismiss && (
            <button onClick={onDismiss} className="text-pulso-textMuted hover:text-pulso-error p-1" aria-label="Descartar">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Why it hurts */}
        <div className="p-3 bg-pulso-bgSecondary rounded-xl">
          <div className="flex items-center gap-2 text-sm font-medium text-pulso-warning mb-1">
            <AlertTriangle className="w-4 h-4" />
            Por qué perjudica
          </div>
          <p className="text-sm text-pulso-textSecondary">{recommendation.why_it_hurts}</p>
        </div>

        {/* Solution */}
        <div className="p-3 bg-pulso-lime/10 border border-pulso-lime/20 rounded-xl">
          <div className="flex items-center gap-2 text-sm font-medium text-pulso-lime mb-1">
            <Lightbulb className="w-4 h-4" />
            Solución
          </div>
          <p className="text-sm text-pulso-textPrimary">{recommendation.solution}</p>
        </div>

        {/* Example */}
        <div className="p-3 bg-pulso-violet/10 border border-pulso-violet/20 rounded-xl">
          <div className="flex items-center gap-2 text-sm font-medium text-pulso-violet mb-1">
            <Target className="w-4 h-4" />
            Ejemplo de mejora
          </div>
          <p className="text-sm text-pulso-textSecondary italic">"{recommendation.example}"</p>
        </div>

        {/* Impact */}
        <div className="flex items-center justify-between pt-2 border-t border-pulso-border">
          <div className="flex items-center gap-2">
            <span className="text-xs text-pulso-textMuted">Impacto estimado:</span>
            <div className="flex items-center gap-1">
              <div className="w-24 h-2 bg-pulso-bgSecondary rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pulso-lime to-pulso-violet"
                  style={{ width: `${recommendation.estimated_impact}%` }}
                />
              </div>
              <span className="text-sm font-bold text-pulso-lime">{recommendation.estimated_impact}%</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Recommendation List
interface RecommendationListProps {
  recommendations: Recommendation[];
  compact?: boolean;
  maxVisible?: number;
  onDismiss?: (id: string) => void;
  className?: string;
}

export function RecommendationList({ 
  recommendations, 
  compact = false, 
  maxVisible,
  onDismiss,
  className 
}: RecommendationListProps) {
  const visible = maxVisible ? recommendations.slice(0, maxVisible) : recommendations;
  const remaining = maxVisible && recommendations.length > maxVisible ? recommendations.length - maxVisible : 0;

  return (
    <div className={cn('space-y-3', className)}>
      {visible.map((rec, index) => (
        <RecommendationCard
          key={rec.id}
          recommendation={rec}
          index={index}
          compact={compact}
          onDismiss={onDismiss ? () => onDismiss(rec.id) : undefined}
        />
      ))}
      {remaining > 0 && (
        <button className="w-full text-center p-3 text-pulso-textSecondary hover:text-pulso-lime text-sm font-medium">
          Ver {remaining} recomendaciones más
        </button>
      )}
    </div>
  );
}