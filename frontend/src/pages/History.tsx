import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Filter, Calendar, Search, ChevronDown, ChevronUp, Download } from 'lucide-react';
import { cn } from '../utils';
import { useAuth, useAnalysis, useToast } from '../hooks';
import { ScoreCircle } from '../components/analysis/ScoreCircle';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { VIRAL_CATEGORIES } from '../types';
import { formatRelativeTime, formatDate } from '../utils';

export function History() {
  const navigate = useNavigate();
  const { analyses, fetchAnalyses, deleteAnalysis, isLoading, error, currentAnalysis } = useAnalysis();
  const { success, error: toastError } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'score'>('date');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalyses();
  }, [fetchAnalyses]);

  const filteredAnalyses = analyses
    .filter(a => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (searchQuery && !a.video_id.includes(searchQuery)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return (b.overall_score || 0) - (a.overall_score || 0);
    });

  const handleDelete = async (id: string) => {
    if (confirm('¿Eliminar este análisis?')) {
      const result = await deleteAnalysis(id);
      if (result.success) {
        success('Análisis eliminado');
      } else {
        toastError(result.error || 'Error al eliminar');
      }
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge variant="success" dot>Completado</Badge>;
      case 'processing': return <Badge variant="info" dot>Procesando</Badge>;
      case 'failed': return <Badge variant="error" dot>Error</Badge>;
      default: return <Badge variant="warning" dot>Pendiente</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-pulso-bg">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-pulso-border/50">
        <div className="container-main">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate(-1)} className="p-2 text-pulso-textSecondary hover:text-pulso-textPrimary rounded-lg hover:bg-pulso-bgSecondary">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pulso-lime to-pulso-violet flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-pulso-bg" />
                </div>
                <span className="font-bold text-lg text-pulso-textPrimary">PULSO</span>
              </div>
            </div>
            <h1 className="text-xl font-semibold text-pulso-textPrimary">Historial de análisis</h1>
            <div className="w-16" />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-20 pb-12">
        <div className="container-main">
          {/* Filters */}
          <Card variant="hover" className="mb-6">
            <CardContent className="pt-0">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-pulso-textMuted" />
                  <input
                    type="text"
                    placeholder="Buscar por ID de vídeo..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input pl-10"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="input w-auto"
                  >
                    <option value="all">Todos los estados</option>
                    <option value="completed">Completados</option>
                    <option value="processing">Procesando</option>
                    <option value="failed">Con error</option>
                  </select>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="input w-auto"
                  >
                    <option value="date">Más recientes</option>
                    <option value="score">Mejor puntuación</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          {isLoading && analyses.length === 0 ? (
            <AnalysesSkeleton />
          ) : filteredAnalyses.length === 0 ? (
            <EmptyState 
              title={searchQuery || statusFilter !== 'all' ? 'No se encontraron análisis' : 'Aún no tienes análisis'}
              description={searchQuery || statusFilter !== 'all' 
                ? 'Intenta cambiar los filtros de búsqueda' 
                : 'Empieza analizando tu primer vídeo desde el dashboard'}
              actionLabel={!searchQuery && statusFilter === 'all' ? 'Ir al dashboard' : undefined}
              onAction={() => navigate('/')}
            />
          ) : (
            <div className="space-y-4">
              {filteredAnalyses.map((analysis) => (
                <AnalysisHistoryCard
                  key={analysis.id}
                  analysis={analysis}
                  isExpanded={expandedId === analysis.id}
                  onToggle={() => setExpandedId(expandedId === analysis.id ? null : analysis.id)}
                  onDelete={() => handleDelete(analysis.id)}
                  onView={() => navigate(`/analysis/${analysis.id}`)}
                />
              ))}
            </div>
          )}

          {/* Pagination would go here */}
        </div>
      </main>
    </div>
  );
}

function AnalysisHistoryCard({ 
  analysis, 
  isExpanded, 
  onToggle, 
  onDelete, 
  onView 
}: { 
  analysis: any; 
  isExpanded: boolean; 
  onToggle: () => void; 
  onDelete: () => void; 
  onView: () => void;
}) {
  const categoryInfo = analysis.viral_potential_category 
    ? VIRAL_CATEGORIES[analysis.viral_potential_category as keyof typeof VIRAL_CATEGORIES] 
    : null;

  return (
    <Card variant="hover" className="overflow-hidden">
      <div className="p-4" onClick={onView}>
        <div className="flex items-start gap-4">
          {/* Score Circle */}
          <ScoreCircle 
            score={analysis.overall_score || 0} 
            size="sm" 
            showLabel={false}
            className="flex-shrink-0"
          />
          
          {/* Main Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-4 mb-2">
              <div className="flex items-center gap-3">
                <span className="font-medium text-pulso-textPrimary truncate">
                  Vídeo {analysis.video_id.slice(0, 8)}...
                </span>
                {categoryInfo && (
                  <Badge variant={categoryInfo.color.replace('text-', '') as any} className="text-xs">
                    {categoryInfo.label}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {getStatusBadge(analysis.status)}
                <span className="text-sm text-pulso-textMuted">{formatRelativeTime(analysis.created_at)}</span>
              </div>
            </div>
            
            <div className="flex items-center gap-4 text-sm text-pulso-textSecondary">
              {analysis.hook_score !== null && (
                <span className="flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  Gancho: {Math.round(analysis.hook_score)}
                </span>
              )}
              {analysis.retention_score !== null && (
                <span className="flex items-center gap-1">
                  <Timer className="w-3 h-3" />
                  Retención: {Math.round(analysis.retention_score)}
                </span>
              )}
              {analysis.shareability_score !== null && (
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3 h-3" />
                  Compartir: {Math.round(analysis.shareability_score)}
                </span>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onToggle(); }}>
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
            <Button variant="primary" size="sm" onClick={(e) => { e.stopPropagation(); onView(); }}>
              Ver análisis
            </Button>
            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
              <Trash2 className="w-4 h-4 text-pulso-error" />
            </Button>
          </div>
        </div>
      </div>
      
      {isExpanded && (
        <div className="px-4 pb-4 border-t border-pulso-border animate-slide-down">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 pt-4">
            <DetailMetric label="Gancho" value={analysis.hook_score} icon={Target} />
            <DetailMetric label="Retención" value={analysis.retention_score} icon={Timer} />
            <DetailMetric label="Narrativa" value={analysis.narrative_score} icon={MessageCircle} />
            <DetailMetric label="Claridad" value={analysis.clarity_score} icon={Award} />
          </div>
          
          {analysis.recommendations && analysis.recommendations.length > 0 && (
            <div className="mt-4 pt-4 border-t border-pulso-border">
              <h4 className="font-medium text-pulso-textSecondary mb-2">Recomendaciones principales</h4>
              <div className="flex flex-wrap gap-2">
                {analysis.recommendations.slice(0, 3).map((rec: any) => (
                  <Badge key={rec.id} variant="lime" className="text-xs">
                    {rec.problem.slice(0, 50)}...
                  </Badge>
                ))}
                {analysis.recommendations.length > 3 && (
                  <Badge variant="violet" className="text-xs">
                    +{analysis.recommendations.length - 3} más
                  </Badge>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function DetailMetric({ label, value, icon: Icon }: { label: string; value: number | null; icon: any }) {
  if (value === null) return null;
  return (
    <div className="p-3 bg-pulso-bgSecondary rounded-xl text-center">
      <Icon className="w-5 h-5 text-pulso-textMuted mx-auto mb-1" />
      <p className="text-lg font-bold text-pulso-textPrimary">{Math.round(value)}</p>
      <p className="text-xs text-pulso-textMuted">{label}</p>
    </div>
  );
}

function AnalysesSkeleton() {
  return (
    <div className="space-y-4">
      {[1,2,3,4,5].map(i => (
        <Card key={i} variant="hover" className="animate-pulse">
          <div className="p-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-pulso-bgSecondary rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-pulso-bgSecondary rounded w-1/3" />
                <div className="h-3 bg-pulso-bgSecondary rounded w-1/4" />
                <div className="flex gap-4">
                  <div className="h-3 bg-pulso-bgSecondary rounded w-24" />
                  <div className="h-3 bg-pulso-bgSecondary rounded w-24" />
                </div>
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ title, description, actionLabel, onAction }: any) {
  return (
    <div className="text-center py-16">
      <div className="w-16 h-16 rounded-2xl bg-pulso-bgSecondary flex items-center justify-center mx-auto mb-4">
        <Calendar className="w-8 h-8 text-pulso-textMuted" />
      </div>
      <h3 className="text-lg font-semibold text-pulso-textPrimary mb-1">{title}</h3>
      <p className="text-pulso-textSecondary mb-4">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" onClick={onAction}>{actionLabel}</Button>
      )}
    </div>
  );
}

import { Target, Timer, MessageCircle, Award, Calendar, ChevronUp, ChevronDown } from 'lucide-react';
import { formatRelativeTime } from '../utils';

function getStatusBadge(status: string) {
  switch (status) {
    case 'completed': return <Badge variant="success" dot>Completado</Badge>;
    case 'processing': return <Badge variant="info" dot>Procesando</Badge>;
    case 'failed': return <Badge variant="error" dot>Error</Badge>;
    default: return <Badge variant="warning" dot>Pendiente</Badge>;
  }
}