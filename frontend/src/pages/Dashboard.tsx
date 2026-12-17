import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, TrendingUp, Clock, Award, BarChart2, Video, Menu, X } from 'lucide-react';
import { cn } from '../utils';
import { useAuth, useVideoUpload, useVideoList, useDashboard, useToast } from '../hooks';
import { VideoUpload } from '../components/video/VideoUpload';
import { ScoreCircle } from '../components/analysis/ScoreCircle';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { VIRAL_CATEGORIES } from '../types';

export function Dashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const { fetchVideos, videos, isLoading: videosLoading } = useVideoList();
  const { fetchStats, totalAnalyses, completedAnalyses, averageScore, scoreDistribution, recentScores, isLoading: statsLoading } = useDashboard();
  const { success, error } = useToast();
  const [showUpload, setShowUpload] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const upload = useVideoUpload({
    onVideoReady: () => setShowUpload(true),
    onAnalyze: (videoId) => {
      // Navigate to analysis page
      window.location.href = `/analysis/${videoId}`;
    },
  });

  useEffect(() => {
    fetchVideos();
    fetchStats();
  }, [fetchVideos, fetchStats]);

  const handleAnalyzeComplete = (videoId: string) => {
    success('Vídeo subido correctamente. Redirigiendo al análisis...');
    setShowUpload(false);
    upload.reset();
    setTimeout(() => {
      window.location.href = `/analysis/${videoId}`;
    }, 1000);
  };

  if (authLoading) {
    return <DashboardSkeleton />;
  }

  if (!user) {
    return <AuthPrompt />;
  }

  return (
    <div className="min-h-screen bg-pulso-bg">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-pulso-border/50">
        <div className="container-main">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2" aria-label="PULSO - Inicio">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pulso-lime to-pulso-violet flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-pulso-bg" />
              </div>
              <span className="font-bold text-lg text-pulso-textPrimary">PULSO</span>
              <span className="text-xs text-pulso-textMuted uppercase tracking-wide">Viral Lab</span>
            </Link>

            <div className="hidden md:flex items-center gap-4">
              <Link to="/history" className="text-sm text-pulso-textSecondary hover:text-pulso-textPrimary transition-colors">
                Historial
              </Link>
              <Link to="/compare" className="text-sm text-pulso-textSecondary hover:text-pulso-textPrimary transition-colors">
                Comparar
              </Link>
              <Link to="/settings" className="text-sm text-pulso-textSecondary hover:text-pulso-textPrimary transition-colors">
                Configuración
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setShowUpload(true)}>
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Nuevo análisis</span>
              </Button>
              <div className="hidden sm:block w-px h-6 bg-pulso-border" />
              <div className="flex items-center gap-2 px-3 py-1.5 bg-pulso-bgSecondary rounded-xl">
                <div className="w-2 h-2 rounded-full bg-pulso-success" />
                <span className="text-sm font-medium text-pulso-textPrimary">{user.full_name || user.email.split('@')[0]}</span>
              </div>
            </div>

            <button 
              className="md:hidden p-2" 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-pulso-border/50 px-4">
            <div className="flex flex-col gap-2">
              <Link to="/history" className="px-3 py-2 text-pulso-textSecondary hover:text-pulso-textPrimary rounded-lg">Historial</Link>
              <Link to="/compare" className="px-3 py-2 text-pulso-textSecondary hover:text-pulso-textPrimary rounded-lg">Comparar</Link>
              <Link to="/settings" className="px-3 py-2 text-pulso-textSecondary hover:text-pulso-textPrimary rounded-lg">Configuración</Link>
            </div>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <main className="pt-20 pb-12">
        <div className="container-main">
          {/* Welcome Section */}
          <section className="mb-10 animate-in">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold text-pulso-textPrimary">
                  Bienvenido, {user.full_name || 'creador'}
                </h1>
                <p className="text-pulso-textSecondary mt-1">
                  Analiza tus vídeos y descubre su potencial viral real
                </p>
              </div>
              <Button 
                variant="primary" 
                size="lg" 
                onClick={() => setShowUpload(true)}
                className="w-full sm:w-auto"
              >
                <Video className="w-5 h-5" />
                Analizar nuevo vídeo
              </Button>
            </div>
          </section>

          {/* Stats Cards */}
          <section className="mb-10" aria-label="Estadísticas generales">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                icon={Video}
                label="Vídeos subidos"
                value={videos.length}
                color="lime"
              />
              <StatCard
                icon={TrendingUp}
                label="Análisis completados"
                value={completedAnalyses}
                valueSecondary={`de ${totalAnalyses} totales`}
                color="violet"
              />
              <StatCard
                icon={Award}
                label="Puntuación media"
                value={averageScore > 0 ? Math.round(averageScore) : '—'}
                color="warning"
              />
              <StatCard
                icon={BarChart2}
                label="Categoría más frecuente"
                value={getTopCategory(scoreDistribution)}
                color="info"
              />
            </div>
          </section>

          {/* Quick Actions */}
          <section className="mb-10" aria-label="Acciones rápidas">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <ActionCard
                icon={Plus}
                title="Analizar vídeo"
                description="Sube un vídeo y obtén su puntuación de viralidad con recomendaciones específicas"
                onClick={() => setShowUpload(true)}
                primary
              />
              <ActionCard
                icon={Clock}
                title="Ver historial"
                description="Consulta tus análisis anteriores y la evolución de tus puntuaciones"
                onClick={() => window.location.href = '/history'}
              />
              <ActionCard
                icon={TrendingUp}
                title="Comparar vídeos"
                description="Compara dos análisis lado a lado para ver qué funcionó mejor"
                onClick={() => window.location.href = '/compare'}
              />
            </div>
          </section>

          {/* Recent Videos */}
          <section className="mb-10" aria-label="Últimos vídeos">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-pulso-textPrimary">Últimos vídeos</h2>
              <Button variant="ghost" size="sm" onClick={() => window.location.href = '/history'}>
                Ver todo
              </Button>
            </div>
            
            {videosLoading ? (
              <VideosSkeleton />
            ) : videos.length === 0 ? (
              <EmptyState
                icon={Video}
                title="Aún no has subido vídeos"
                description="Empieza analizando tu primer vídeo para ver su potencial viral"
                actionLabel="Analizar vídeo"
                onAction={() => setShowUpload(true)}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {videos.slice(0, 6).map((video) => (
                  <VideoCard key={video.id} video={video} />
                ))}
              </div>
            )}
          </section>

          {/* Recent Scores Trend */}
          {recentScores.length > 0 && (
            <section aria-label="Evolución de puntuaciones">
              <h2 className="text-xl font-semibold text-pulso-textPrimary mb-6">Evolución de tus puntuaciones</h2>
              <Card variant="hover">
                <CardContent className="py-2">
                  <ScoreTrendChart data={recentScores} />
                </CardContent>
              </Card>
            </section>
          )}
        </div>
      </main>

      {/* Upload Modal */}
      {showUpload && (
        <UploadModal 
          isOpen={showUpload} 
          onClose={() => { setShowUpload(false); upload.reset(); }}
          onAnalyze={handleAnalyzeComplete}
          upload={upload}
        />
      )}
    </div>
  );
}

// Helper Components
function StatCard({ icon: Icon, label, value, valueSecondary, color }: any) {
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
    <Card variant="hover" className="text-center">
      <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3', bgMap[color])}>
        <Icon className={cn('w-6 h-6', colorMap[color])} />
      </div>
      <p className="text-3xl font-bold text-pulso-textPrimary">{value}</p>
      <p className="text-sm text-pulso-textSecondary">{label}</p>
      {valueSecondary && <p className="text-xs text-pulso-textMuted mt-1">{valueSecondary}</p>}
    </Card>
  );
}

function ActionCard({ icon: Icon, title, description, onClick, primary }: any) {
  return (
    <Card 
      variant="interactive" 
      onClick={onClick}
      className={cn('text-left', primary && 'ring-2 ring-pulso-lime/50')}
    >
      <div className="flex items-start gap-4">
        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', 
          primary ? 'bg-pulso-lime/20' : 'bg-pulso-bgSecondary')}>
          <Icon className={cn('w-6 h-6', primary ? 'text-pulso-lime' : 'text-pulso-textMuted')} />
        </div>
        <div>
          <h3 className="font-semibold text-pulso-textPrimary">{title}</h3>
          <p className="text-sm text-pulso-textSecondary mt-1">{description}</p>
        </div>
      </div>
    </Card>
  );
}

function VideoCard({ video }: { video: any }) {
  const formatDate = (date: string) => new Date(date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  
  return (
    <Card variant="hover" className="group">
      <div className="aspect-video bg-pulso-bgSecondary rounded-xl overflow-hidden relative mb-3">
        {video.duration && (
          <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-pulso-bg/90 text-xs font-medium rounded">
            {formatDuration(video.duration)}
          </span>
        )}
      </div>
      <h4 className="font-medium text-pulso-textPrimary truncate mb-1">{video.original_filename}</h4>
      <div className="flex items-center gap-4 text-sm text-pulso-textMuted">
        <span>{formatDate(video.created_at)}</span>
        {video.duration && <span>• {formatFileSize(video.file_size)}</span>}
      </div>
    </Card>
  );
}

function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: any) {
  return (
    <Card variant="hover" className="col-span-full text-center py-12">
      <div className="w-16 h-16 rounded-2xl bg-pulso-bgSecondary flex items-center justify-center mx-auto mb-4">
        <Icon className="w-8 h-8 text-pulso-textMuted" />
      </div>
      <h3 className="text-lg font-semibold text-pulso-textPrimary mb-1">{title}</h3>
      <p className="text-pulso-textSecondary mb-4">{description}</p>
      <Button variant="primary" onClick={onAction}>{actionLabel}</Button>
    </Card>
  );
}

function ScoreTrendChart({ data }: { data: { score: number; date: string }[] }) {
  const reversed = [...data].reverse();
  const points = reversed.map((d, i) => {
    const x = (i / Math.max(1, reversed.length - 1)) * 100;
    const y = 100 - d.score;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="h-40 relative">
      <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="trendGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a3e635" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <polygon points={`0,100 ${points} 100,100`} fill="url(#trendGradient)" />
        <polyline points={points} fill="none" stroke="url(#trendGradient)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {reversed.map((d, i) => {
          const x = (i / Math.max(1, reversed.length - 1)) * 100;
          const y = 100 - d.score;
          return <circle key={i} cx={x} cy={y} r="3" fill="#a3e635" stroke="#0a0f1a" strokeWidth="2" />;
        })}
      </svg>
      <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-pulso-textMuted px-2">
        {reversed.map((d, i) => i % Math.ceil(reversed.length / 4) === 0 && (
          <span key={i}>{new Date(d.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</span>
        ))}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-pulso-bg pt-20 pb-12">
      <div className="container-main space-y-8 animate-pulse">
        <div className="h-12 bg-pulso-bgSecondary rounded-xl w-3/4" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-24 bg-pulso-bgSecondary rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-32 bg-pulso-bgSecondary rounded-2xl" />)}
        </div>
        <div className="h-8 bg-pulso-bgSecondary rounded-xl w-1/4" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i => <div key={i} className="h-40 bg-pulso-bgSecondary rounded-2xl" />)}
        </div>
      </div>
    </div>
  );
}

function VideosSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[1,2,3,4,5,6].map(i => (
        <Card key={i} variant="hover" className="animate-pulse">
          <div className="aspect-video bg-pulso-bgSecondary rounded-xl mb-3" />
          <div className="h-4 bg-pulso-bgSecondary rounded w-3/4 mb-2" />
          <div className="h-3 bg-pulso-bgSecondary rounded w-1/2" />
        </Card>
      ))}
    </div>
  );
}

function AuthPrompt() {
  return (
    <div className="min-h-screen bg-pulso-bg flex items-center justify-center p-4">
      <Card variant="hover" className="w-full max-w-md text-center p-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pulso-lime to-pulso-violet flex items-center justify-center mx-auto mb-6">
          <TrendingUp className="w-8 h-8 text-pulso-bg" />
        </div>
        <h1 className="text-2xl font-bold text-pulso-textPrimary mb-2">Bienvenido a PULSO</h1>
        <p className="text-pulso-textSecondary mb-6">Inicia sesión o regístrate para empezar a analizar tus vídeos</p>
        <div className="flex flex-col gap-3">
          <a href="/login" className="btn-primary">Iniciar sesión</a>
          <a href="/register" className="btn-secondary">Crear cuenta</a>
        </div>
      </Card>
    </div>
  );
}

function UploadModal({ isOpen, onClose, onAnalyze, upload }: any) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-pulso-bg/80 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-pulso-bgCard rounded-2xl border border-pulso-border" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-pulso-border flex items-center justify-between">
          <h2 className="text-xl font-semibold text-pulso-textPrimary">Subir y analizar vídeo</h2>
          <button onClick={onClose} className="p-1 text-pulso-textMuted hover:text-pulso-textPrimary rounded-lg hover:bg-pulso-bgSecondary">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">
          <VideoUpload
            onVideoReady={() => {}}
            onAnalyze={onAnalyze}
            showAnalyzeButton={true}
            analyzeButtonText="Subir y analizar"
          />
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { formatDuration, formatFileSize } from '../utils';
import { X } from 'lucide-react';

function getTopCategory(distribution: Record<string, number>): string {
  const entries = Object.entries(distribution);
  if (entries.length === 0) return '—';
  const top = entries.sort((a, b) => b[1] - a[1])[0];
  return VIRAL_CATEGORIES[top[0] as keyof typeof VIRAL_CATEGORIES]?.label || top[0];
}