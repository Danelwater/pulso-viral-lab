import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, TrendingUp, Target, Timer, MessageCircle, Award, Brain, Zap, Heart, Bookmark, Share2, Users, Minus, Check, X } from 'lucide-react';
import { cn } from '../utils';
import { useAuth, useAnalysis, useToast } from '../hooks';
import { ScoreCircle } from '../components/analysis/ScoreCircle';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { VIRAL_CATEGORIES } from '../types';
import { formatRelativeTime } from '../utils';

const metrics = [
  { key: 'overall_score', label: 'Puntuación global', icon: Award },
  { key: 'hook_score', label: 'Gancho', icon: Target },
  { key: 'retention_score', label: 'Retención', icon: Timer },
  { key: 'narrative_score', label: 'Narrativa', icon: MessageCircle },
  { key: 'clarity_score', label: 'Claridad', icon: Award },
  { key: 'originality_score', label: 'Originalidad', icon: Brain },
  { key: 'emotional_score', label: 'Emoción', icon: Heart },
  { key: 'shareability_score', label: 'Compartibilidad', icon: Share2 },
  { key: 'audience_fit_score', label: 'Ajuste audiencia', icon: Users },
];

export function Compare() {
  const navigate = useNavigate();
  const { analyses, fetchAnalyses, compareAnalyses, isLoading } = useAnalysis();
  const { success, error: toastError } = useToast();
  const [selected1, setSelected1] = useState<string | null>(null);
  const [selected2, setSelected2] = useState<string | null>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    fetchAnalyses();
  }, [fetchAnalyses]);

  const completedAnalyses = analyses.filter(a => a.status === 'completed');

  const handleCompare = async () => {
    if (!selected1 || !selected2 || selected1 === selected2) return;
    setComparing(true);
    try {
      const result = await compareAnalyses(selected1, selected2);
      setComparison(result);
    } catch (err) {
      toastError('Error al comparar');
    } finally {
      setComparing(false);
    }
  };

  const handleSelect = (id: string, slot: 1 | 2) => {
    if (slot === 1) {
      setSelected1(id);
    } else {
      setSelected2(id);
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
                  <TrendingUp className="w-5 h-5 text-pulso-bg" />
                </div>
                <span className="font-bold text-lg text-pulso-textPrimary">PULSO</span>
              </div>
            </div>
            <h1 className="text-xl font-semibold text-pulso-textPrimary">Comparar análisis</h1>
            <div className="w-16" />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-20 pb-12">
        <div className="container-main">
          {/* Selection */}
          <section className="mb-8" aria-label="Selección de análisis">
            <h2 className="text-xl font-semibold text-pulso-textPrimary mb-6">Selecciona dos análisis para comparar</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SelectionCard
                slot={1}
                selectedId={selected1}
                analyses={completedAnalyses}
                onSelect={handleSelect}
                label="Primer vídeo"
              />
              <SelectionCard
                slot={2}
                selectedId={selected2}
                analyses={completedAnalyses}
                onSelect={handleSelect}
                label="Segundo vídeo"
              />
            </div>

            {selected1 && selected2 && selected1 !== selected2 && (
              <div className="mt-6 text-center">
                <Button 
                  variant="primary" 
                  size="lg" 
                  onClick={handleCompare}
                  disabled={comparing}
                  className="w-full sm:w-auto"
                >
                  {comparing ? (
                    <>
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
                      Comparando...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-5 h-5" />
                      Comparar análisis
                    </>
                  )}
                </Button>
              </div>
            )}

            {(selected1 === selected2) && selected1 && (
              <div className="mt-4 text-center">
                <Badge variant="warning">Selecciona dos análisis diferentes</Badge>
              </div>
            )}
          </section>

          {/* Comparison Results */}
          {comparison && (
            <section aria-label="Resultados de comparación">
              <ComparisonResults comparison={comparison} />
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function SelectionCard({ slot, selectedId, analyses, onSelect, label }: any) {
  const selected = analyses.find(a => a.id === selectedId);
  
  return (
    <Card variant="hover" className={cn('relative', selectedId ? 'ring-2 ring-pulso-lime/50' : '')}>
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-medium text-pulso-textSecondary">{label}</span>
          {selectedId && (
            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onSelect('', slot); }}>
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
        
        {selected ? (
          <div onClick={() => onSelect(selectedId!, slot)}>
            <div className="flex items-center gap-4 mb-3">
              <ScoreCircle score={selected.overall_score || 0} size="sm" showLabel={false} />
              <div>
                <p className="font-medium text-pulso-textPrimary">Vídeo {selected.video_id.slice(0, 8)}...</p>
                <p className="text-sm text-pulso-textMuted">{formatRelativeTime(selected.created_at)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 bg-pulso-bgSecondary rounded-xl">
                <p className="text-xs text-pulso-textMuted">Gancho</p>
                <p className="font-bold text-pulso-violet">{Math.round(selected.hook_score || 0)}</p>
              </div>
              <div className="p-2 bg-pulso-bgSecondary rounded-xl">
                <p className="text-xs text-pulso-textMuted">Retención</p>
                <p className="font-bold text-pulso-lime">{Math.round(selected.retention_score || 0)}</p>
              </div>
              <div className="p-2 bg-pulso-bgSecondary rounded-xl">
                <p className="text-xs text-pulso-textMuted">Compartir</p>
                <p className="font-bold text-pulso-info">{Math.round(selected.shareability_score || 0)}</p>
              </div>
            </div>
          </div>
        ) : (
          <div 
            className="border-2 border-dashed border-pulso-border rounded-xl p-8 text-center hover:border-pulso-lime/50 transition-colors cursor-pointer"
            onClick={() => {}}
            role="button"
            tabIndex={0}
          >
            <div className="w-12 h-12 rounded-xl bg-pulso-bgSecondary flex items-center justify-center mx-auto mb-3">
              <TrendingUp className="w-6 h-6 text-pulso-textMuted" />
            </div>
            <p className="text-pulso-textSecondary">Haz clic para seleccionar</p>
          </div>
        )}
      </div>
      
      {!selected && (
        <AnalysisDropdown 
          analyses={analyses} 
          selectedId={selectedId} 
          onSelect={(id) => onSelect(id, slot)}
          slot={slot}
        />
      )}
    </Card>
  );
}

function AnalysisDropdown({ analyses, selectedId, onSelect, slot }: any) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = analyses
    .filter(a => a.id !== (slot === 1 ? selectedId : ''))
    .filter(a => a.video_id.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 10);

  return (
    <div className="relative mt-2">
      <button
        className="w-full px-3 py-2 bg-pulso-bgSecondary border border-pulso-border rounded-xl text-left text-pulso-textSecondary hover:border-pulso-lime/50 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <span className="flex items-center justify-between">
          Seleccionar análisis
          <ChevronDown className="w-4 h-4 ml-2" />
        </span>
      </button>
      
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-pulso-bgCard border border-pulso-border rounded-xl overflow-hidden z-10 max-h-96 overflow-y-auto">
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="p-3 border-b border-pulso-border w-full bg-pulso-bg"
            autoFocus
          />
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-pulso-textMuted">No se encontraron análisis</div>
          ) : (
            <div className="max-h-64 overflow-y-auto">
              {filtered.map(analysis => (
                <button
                  key={analysis.id}
                  className="w-full px-4 py-3 text-left hover:bg-pulso-bgSecondary border-b border-pulso-border/50 last:border-0 transition-colors"
                  onClick={() => { onSelect(analysis.id); setOpen(false); }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-pulso-textPrimary">Vídeo {analysis.video_id.slice(0, 8)}...</p>
                      <p className="text-sm text-pulso-textMuted">{formatRelativeTime(analysis.created_at)}</p>
                    </div>
                    <ScoreCircle score={analysis.overall_score || 0} size="sm" showLabel={false} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ComparisonResults({ comparison }: { comparison: any }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-pulso-textPrimary">Resultados de la comparación</h2>
        <Badge variant="lime">{comparison.score_comparison.filter((m: any) => m.winner === 1).length} victorias · {comparison.score_comparison.filter((m: any) => m.winner === 2).length} victorias</Badge>
      </div>

      {/* Score Comparison */}
      <Card variant="hover">
        <CardHeader>
          <h3 className="text-lg font-semibold text-pulso-textPrimary">Comparación de métricas</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {comparison.score_comparison.map((metric: any) => (
              <MetricComparisonRow key={metric.metric} metric={metric} />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recommendations Comparison */}
      <Card variant="hover">
        <CardHeader>
          <h3 className="text-lg font-semibold text-pulso-textPrimary">Recomendaciones comparadas</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {comparison.recommendation_comparison.map((rec: any) => (
              <RecommendationComparisonRow key={rec.id} rec={rec} />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MetricComparisonRow({ metric }: { metric: any }) {
  const winner1 = metric.winner === 1;
  const winner2 = metric.winner === 2;
  const tie = metric.winner === 0;

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl">
      <div className="flex items-center justify-between mb-3">
        <span className="font-medium text-pulso-textPrimary">{metric.metric}</span>
        <span className={cn('text-sm font-bold', winner1 ? 'text-pulso-lime' : winner2 ? 'text-pulso-violet' : 'text-pulso-textMuted')}>
          {tie ? 'Empate' : winner1 ? `+${metric.difference.toFixed(1)}` : `${metric.difference.toFixed(1)}`}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className={cn('text-center p-3 rounded-xl', winner1 ? 'bg-pulso-lime/10 ring-1 ring-pulso-lime/50' : '')}>
          <p className="text-xs text-pulso-textMuted">Vídeo 1</p>
          <p className={cn('text-2xl font-bold', winner1 ? 'text-pulso-lime' : 'text-pulso-textPrimary')}>{metric.video_1.toFixed(1)}</p>
          {winner1 && <Check className="w-5 h-5 text-pulso-lime mx-auto mt-1" />}
        </div>
        <div className="flex items-center justify-center text-pulso-textMuted">
          <Minus className="w-6 h-6" />
        </div>
        <div className={cn('text-center p-3 rounded-xl', winner2 ? 'bg-pulso-violet/10 ring-1 ring-pulso-violet/50' : '')}>
          <p className="text-xs text-pulso-textMuted">Vídeo 2</p>
          <p className={cn('text-2xl font-bold', winner2 ? 'text-pulso-violet' : 'text-pulso-textPrimary')}>{metric.video_2.toFixed(1)}</p>
          {winner2 && <Check className="w-5 h-5 text-pulso-violet mx-auto mt-1" />}
        </div>
      </div>
    </div>
  );
}

function RecommendationComparisonRow({ rec }: { rec: any }) {
  const inBoth = rec.video_1 && rec.video_2;
  const only1 = rec.video_1 && !rec.video_2;
  const only2 = rec.video_2 && !rec.video_1;

  return (
    <div className="p-4 bg-pulso-bgSecondary rounded-xl">
      <div className="flex items-center gap-2 mb-3">
        <span className="font-medium text-pulso-textPrimary capitalize">{rec.id.replace('_', ' ')}</span>
        {inBoth && <Badge variant="success" size="sm">En ambos</Badge>}
        {only1 && <Badge variant="lime" size="sm">Solo vídeo 1</Badge>}
        {only2 && <Badge variant="violet" size="sm">Solo vídeo 2</Badge>}
      </div>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-pulso-textMuted">Vídeo 1</p>
          <p className={cn('font-medium', rec.video_1 ? 'text-pulso-textPrimary' : 'text-pulso-textMuted')}>
            {rec.video_1 ? rec.video_1.problem : 'No detectado'}
          </p>
        </div>
        <div>
          <p className="text-pulso-textMuted">Vídeo 2</p>
          <p className={cn('font-medium', rec.video_2 ? 'text-pulso-textPrimary' : 'text-pulso-textMuted')}>
            {rec.video_2 ? rec.video_2.problem : 'No detectado'}
          </p>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ChevronDown, ChevronUp, X, Check, Minus, TrendingUp } from 'lucide-react';
import { formatRelativeTime } from '../utils';