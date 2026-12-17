import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Share2, RefreshCw, Trash2, ChevronDown, ChevronUp, Video, Target, Timer, MessageCircle, Award, Brain } from 'lucide-react';
import { cn } from '../utils';
import { useAuth, useAnalysis, useToast } from '../hooks';
import { ScoreCircle, ScoreGrid } from '../components/analysis/ScoreCircle';
import { HookAnalysisCard } from '../components/analysis/HookAnalysis';
import { RetentionAnalysisCard } from '../components/analysis/RetentionAnalysis';
import { EngagementAnalysisCard } from '../components/analysis/EngagementAnalysis';
import { ComparisonPatternsCard } from '../components/analysis/ComparisonPatterns';
import { RecommendationList } from '../components/analysis/RecommendationCard';
import { VideoPlayer } from '../components/video/VideoPlayer';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { VIRAL_CATEGORIES, ViralPotentialCategory } from '../types';
import { formatDuration, formatRelativeTime } from '../utils';

export function AnalysisResult() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentAnalysis, fetchAnalysis, watchAnalysis, stopWatching, deleteAnalysis, isLoading, error } = useAnalysis();
  const { success, error: toastError } = useToast();
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    hook: true,
    retention: true,
    engagement: true,
    recommendations: true,
    patterns: true,
  });
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchAnalysis(id);
    }
    return () => stopWatching();
  }, [id, fetchAnalysis, stopWatching]);

  useEffect(() => {
    if (currentAnalysis && currentAnalysis.status === 'processing') {
      watchAnalysis(id!);
    }
  }, [currentAnalysis, watchAnalysis, id]);

  const handleDelete = async () => {
    if (confirm('¿Estás seguro de que quieres eliminar este análisis?')) {
      const result = await deleteAnalysis(id!);
      if (result.success) {
        success('Análisis eliminado');
        navigate('/history');
      } else {
        toastError(result.error || 'Error al eliminar');
      }
    }
  };

  const handleRetry = () => {
    if (id) {
      fetchAnalysis(id);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  if (isLoading && !currentAnalysis) {
    return <AnalysisSkeleton />;
  }

  if (error && !currentAnalysis) {
    return <ErrorState onRetry={handleRetry} message={error} />;
  }

  if (!currentAnalysis) {
    return <div className="min-h-screen bg-pulso-bg flex items-center justify-center"><p className="text-pulso-textSecondary">Cargando...</p></div>;
  }

  const analysis = currentAnalysis;
  const categoryInfo = VIRAL_CATEGORIES[analysis.viral_potential_category as ViralPotentialCategory] || VIRAL_CATEGORIES.moderate;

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
                  <Award className="w-5 h-5 text-pulso-bg" />
                </div>
                <span className="font-bold text-lg text-pulso-textPrimary">PULSO</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant={categoryInfo.color.replace('text-', '') as any} className="text-xs">
                {categoryInfo.label}
              </Badge>
              <span className={cn('text-lg font-bold', categoryInfo.color)}>{Math.round(analysis.overall_score)}</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-20 pb-12">
        <div className="container-main">
          {/* Header */}
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-pulso-textPrimary">
                  Análisis de vídeo
                </h1>
                <p className="text-pulso-textSecondary mt-1">
                  {analysis.video_id ? `Vídeo: ${analysis.video_id.slice(0, 8)}...` : 'Análisis completado'} · {formatRelativeTime(analysis.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => { if (videoUrl) window.open(videoUrl, '_blank'); }}>
                  <Video className="w-4 h-4" />
                  Ver vídeo original
                </Button>
                <Button variant="ghost" onClick={handleDelete}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Video Preview */}
            {videoUrl && (
              <Card variant="hover" className="mb-8 overflow-hidden">
                <VideoPlayer src={videoUrl} className="aspect-video max-h-[500px]" />
              </Card>
            )}
          </div>

          {/* Main Score */}
          <section className="mb-8" aria-label="Puntuación principal">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Big Score */}
              <Card variant="hover" className="lg:col-span-1 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-pulso-lime/20 to-transparent rounded-full blur-2xl" />
                <CardContent className="relative p-8 text-center">
                  <ScoreCircle 
                    score={analysis.overall_score} 
                    size="xl" 
                    label="Potencial viral estimado"
                    showLabel={true}
                  />
                  <div className="mt-6">
                    <Badge 
                      variant={categoryInfo.color.replace('text-', '') as any} 
                      className="text-base px-4 py-2"
                    >
                      {categoryInfo.label} ({categoryInfo.range})
                    </Badge>
                  </div>
                  {analysis.confidence !== null && (
                    <div className="mt-4 flex items-center justify-center gap-2 text-sm text-pulso-textSecondary">
                      <Brain className="w-4 h-4" />
                      <span>Confianza del modelo: {Math.round(analysis.confidence)}%</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Score Breakdown */}
              <Card variant="hover" className="lg:col-span-2">
                <CardHeader>
                  <h3 className="text-lg font-semibold text-pulso-textPrimary">Desglose de puntuación</h3>
                  <p className="text-sm text-pulso-textSecondary mt-1">Cada dimensión contribuye a la puntuación final</p>
                </CardHeader>
                <CardContent>
                  <ScoreGrid
                    scores={[
                      { key: 'hook', label: 'Gancho inicial', score: analysis.hook_score || 0 },
                      { key: 'retention', label: 'Retención', score: analysis.retention_score || 0 },
                      { key: 'narrative', label: 'Narrativa', score: analysis.narrative_score || 0 },
                      { key: 'clarity', label: 'Claridad', score: analysis.clarity_score || 0 },
                      { key: 'originality', label: 'Originalidad', score: analysis.originality_score || 0 },
                      { key: 'emotional', label: 'Emoción', score: analysis.emotional_score || 0 },
                      { key: 'shareability', label: 'Compartibilidad', score: analysis.shareability_score || 0 },
                      { key: 'audience_fit', label: 'Ajuste audiencia', score: analysis.audience_fit_score || 0 },
                    ]}
                    size="md"
                    columns={4}
                  />
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Detailed Analysis Sections */}
          <div className="space-y-6">
            {/* Hook Analysis */}
            <AnalysisSection
              title="Análisis del gancho"
              icon={Target}
              color="violet"
              expanded={expandedSections.hook}
              onToggle={() => toggleSection('hook')}
            >
              {analysis.hook_analysis && <HookAnalysisCard analysis={analysis.hook_analysis} />}
            </AnalysisSection>

            {/* Retention Analysis */}
            <AnalysisSection
              title="Análisis de retención"
              icon={Timer}
              color="lime"
              expanded={expandedSections.retention}
              onToggle={() => toggleSection('retention')}
            >
              {analysis.retention_analysis && <RetentionAnalysisCard analysis={analysis.retention_analysis} />}
            </AnalysisSection>

            {/* Engagement Analysis */}
            <AnalysisSection
              title="Capacidad de interacción"
              icon={MessageCircle}
              color="info"
              expanded={expandedSections.engagement}
              onToggle={() => toggleSection('engagement')}
            >
              {analysis.engagement_analysis && <EngagementAnalysisCard analysis={analysis.engagement_analysis} />}
            </AnalysisSection>

            {/* Recommendations */}
            <AnalysisSection
              title="Recomendaciones de mejora"
              icon={Award}
              color="warning"
              expanded={expandedSections.recommendations}
              onToggle={() => toggleSection('recommendations')}
              badge={analysis.recommendations?.length}
            >
              {analysis.recommendations && analysis.recommendations.length > 0 && (
                <RecommendationList recommendations={analysis.recommendations} />
              )}
              {!analysis.recommendations?.length && (
                <div className="text-center py-8 text-pulso-textSecondary">
                  No hay recomendaciones específicas para este vídeo.
                </div>
              )}
            </AnalysisSection>

            {/* Comparison Patterns */}
            <AnalysisSection
              title="Patrones de alto rendimiento"
              icon={TrendingUp}
              color="violet"
              expanded={expandedSections.patterns}
              onToggle={() => toggleSection('patterns')}
            >
              {analysis.comparison_patterns && analysis.comparison_patterns.length > 0 && (
                <ComparisonPatternsCard patterns={analysis.comparison_patterns} />
              )}
              {!analysis.comparison_patterns?.length && (
                <div className="text-center py-8 text-pulso-textSecondary">
                  No se encontraron patrones de referencia para este tipo de contenido.
                </div>
              )}
            </AnalysisSection>
          </div>

          {/* Technical Details */}
          <details className="mt-8">
            <summary className="cursor-pointer flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
              <span className="font-medium text-pulso-textPrimary">Detalles técnicos</summary>
              <ChevronDown className="w-5 h-5 text-pulso-textMuted" />
            </summary>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <DetailItem label="Versión del modelo" value={analysis.model_version || '—'} />
                <DetailItem label="Tiempo de procesamiento" value={analysis.processing_time ? `${analysis.processing_time.toFixed(1)}s` : '—'} />
                <DetailItem label="Fecha de análisis" value={formatRelativeTime(analysis.created_at)} />
                <DetailItem label="Estado" value={analysis.status} />
              </div>
              {analysis.transcription && (
                <div>
                  <h4 className="font-medium text-pulso-textPrimary mb-2">Transcripción</h4>
                  <p className="text-sm text-pulso-textSecondary bg-pulso-bg p-4 rounded-xl whitespace-pre-wrap">{analysis.transcription}</p>
                </div>
              )}
            </div>
          </details>
        </div>
      </main>
    </div>
  );
}

// Components
function AnalysisSection({ title, icon: Icon, color, expanded, onToggle, badge, children }: any) {
  const colorMap = {
    lime: 'text-pulso-lime',
    violet: 'text-pulso-violet',
    warning: 'text-pulso-warning',
    info: 'text-pulso-info',
  };
  const bgMap = {
    lime: 'bg-pulso-lime/20',
    violet: 'bg-pulso-violet/20',
    warning: 'bg-pulso-warning/20',
    info: 'bg-pulso-info/20',
  };

  return (
    <Card variant="hover">
      <CardHeader className="cursor-pointer" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', bgMap[color])}>
              <Icon className={cn('w-5 h-5', colorMap[color])} />
            </div>
            <h3 className="text-lg font-semibold text-pulso-textPrimary">{title}</h3>
          </div>
          <div className="flex items-center gap-2">
            {badge && <Badge variant="lime" size="sm">{badge} items</Badge>}
            {expanded ? <ChevronUp className="w-5 h-5 text-pulso-textMuted" /> : <ChevronDown className="w-5 h-5 text-pulso-textMuted" />}
          </div>
        </div>
      </CardHeader>
      {expanded && <CardContent>{children}</CardContent>}
    </Card>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 bg-pulso-bg rounded-xl">
      <p className="text-xs text-pulso-textMuted">{label}</p>
      <p className="font-medium text-pulso-textPrimary">{value}</p>
    </div>
  );
}

function AnalysisSkeleton() {
  return (
    <div className="min-h-screen bg-pulso-bg pt-20 pb-12">
      <div className="container-main space-y-8 animate-pulse">
        <div className="h-8 bg-pulso-bgSecondary rounded-xl w-1/3" />
        <div className="aspect-video bg-pulso-bgSecondary rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-64 bg-pulso-bgSecondary rounded-2xl" />
          <div className="lg:col-span-2 h-64 bg-pulso-bgSecondary rounded-2xl" />
        </div>
        {[1,2,3,4,5,6].map(i => (
          <div key={i} className="h-80 bg-pulso-bgSecondary rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ onRetry, message }: { onRetry: () => void; message: string }) {
  return (
    <div className="min-h-screen bg-pulso-bg flex items-center justify-center p-4">
      <Card variant="hover" className="w-full max-w-md text-center p-8">
        <div className="w-16 h-16 rounded-2xl bg-pulso-error/20 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8 text-pulso-error" />
        </div>
        <h1 className="text-xl font-bold text-pulso-textPrimary mb-2">Error al cargar el análisis</h1>
        <p className="text-pulso-textSecondary mb-6">{message}</p>
        <Button variant="primary" onClick={onRetry}>Reintentar</Button>
      </Card>
    </div>
  );
}

import { AlertTriangle, ChevronUp, ChevronDown } from 'lucide-react';