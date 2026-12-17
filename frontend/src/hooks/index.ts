import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthStore, useVideoUploadStore, useVideoListStore, useAnalysisStore, useDashboardStore, useUIStore } from '../stores';
import { api } from '../services/api';
import { Video, VideoAnalysis, AnalysisStatusResponse, UploadStateInfo } from '../types';
import { generateId } from '../utils';

// Auth Hooks
export function useAuth() {
  const { user, isAuthenticated, isLoading, setUser, setLoading, logout } = useAuthStore();
  
  const checkAuth = useCallback(async () => {
    setLoading(true);
    try {
      const userData = await api.getCurrentUser();
      setUser(userData);
    } catch {
      setUser(null);
    }
  }, [setUser, setLoading]);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      await api.login(email, password);
      const userData = await api.getCurrentUser();
      setUser(userData);
      return { success: true };
    } catch (error: any) {
      setUser(null);
      return { success: false, error: error.response?.data?.detail || 'Error al iniciar sesión' };
    } finally {
      setLoading(false);
    }
  }, [setUser, setLoading]);

  const register = useCallback(async (email: string, password: string, fullName?: string) => {
    setLoading(true);
    try {
      await api.register(email, password, fullName);
      const token = await api.login(email, password);
      const userData = await api.getCurrentUser();
      setUser(userData);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.detail || 'Error al registrarse' };
    } finally {
      setLoading(false);
    }
  }, [setUser, setLoading]);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      logout();
    }
  }, [logout]);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      checkAuth();
    } else {
      setLoading(false);
    }
  }, [checkAuth, setLoading]);

  return {
    user,
    isAuthenticated,
    isLoading,
    login,
    register,
    logout: handleLogout,
    checkAuth,
  };
}

// Video Upload Hook - CRITICAL for iOS Safari compatibility
export function useVideoUpload() {
  const uploadStore = useVideoUploadStore();
  const [fileInputRef, setFileInputRef] = useState<HTMLInputElement | null>(null);
  const isSelectingRef = useRef(false);

  const handleFileSelect = useCallback(async (file: File | null) => {
    if (!file) {
      uploadStore.reset();
      return;
    }

    // Validate file type
    const allowedTypes = [
      'video/mp4',
      'video/quicktime',
      'video/x-msvideo',
      'video/x-matroska',
      'video/webm',
    ];

    if (!allowedTypes.includes(file.type)) {
      uploadStore.setError('Formato no soportado. Usa MP4, MOV, AVI, MKV o WebM.');
      return;
    }

    // Validate file size (500MB)
    const maxSize = 500 * 1024 * 1024;
    if (file.size > maxSize) {
      uploadStore.setError('El archivo es demasiado grande. Máximo 500MB.');
      return;
    }

    // Create preview URL
    const previewUrl = URL.createObjectURL(file);
    
    uploadStore.setFile(file);
    uploadStore.setPreviewUrl(previewUrl);
    uploadStore.setState({ state: 'selected', progress: 0 });
  }, [uploadStore]);

  const openFilePicker = useCallback(() => {
    if (isSelectingRef.current) return;
    
    // CRITICAL: Direct user interaction required for iOS Safari
    isSelectingRef.current = true;
    uploadStore.setState({ state: 'selecting' });
    
    // Use requestAnimationFrame to ensure we're in a user interaction context
    requestAnimationFrame(() => {
      fileInputRef.current?.click();
    });
  }, [fileInputRef, uploadStore]);

  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    handleFileSelect(file);
    // Reset input to allow selecting same file again
    if (event.target) {
      event.target.value = '';
    }
    isSelectingRef.current = false;
  }, [handleFileSelect]);

  const removeVideo = useCallback(() => {
    if (uploadStore.previewUrl) {
      URL.revokeObjectURL(uploadStore.previewUrl);
    }
    uploadStore.reset();
  }, [uploadStore]);

  const uploadVideo = useCallback(async (onSuccess?: (videoId: string) => void) => {
    const { file } = uploadStore;
    if (!file) return { success: false, error: 'No hay archivo seleccionado' };

    uploadStore.setState({ state: 'analyzing', progress: 0 });

    try {
      const response = await api.uploadVideo(file, (progress) => {
        uploadStore.setProgress(progress);
      });
      
      uploadStore.setState({ state: 'ready', progress: 100 });
      
      if (onSuccess) {
        onSuccess(response.video_id);
      }
      
      return { success: true, videoId: response.video_id };
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Error al subir el vídeo';
      uploadStore.setError(message);
      return { success: false, error: message };
    }
  }, [uploadStore]);

  return {
    ...uploadStore,
    fileInputRef: setFileInputRef,
    openFilePicker,
    handleInputChange,
    removeVideo,
    uploadVideo,
    isReady: uploadStore.state === 'ready' || uploadStore.state === 'selected',
    canAnalyze: uploadStore.state === 'ready',
  };
}

// Video List Hook
export function useVideoList() {
  const { videos, total, page, pageSize, isLoading, error, setVideos, setPage, setLoading, setError, addVideo, removeVideo, clear } = useVideoListStore();

  const fetchVideos = useCallback(async (pageNum = 1) => {
    setLoading(true);
    try {
      const response = await api.getVideos(pageNum, pageSize);
      setVideos(response.videos, response.total);
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Error al cargar vídeos');
    }
  }, [pageSize, setVideos, setLoading, setError]);

  const deleteVideo = useCallback(async (videoId: string) => {
    try {
      await api.deleteVideo(videoId);
      removeVideo(videoId);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.detail || 'Error al eliminar' };
    }
  }, [removeVideo]);

  const refresh = useCallback(() => fetchVideos(page), [fetchVideos, page]);

  return {
    videos,
    total,
    page,
    pageSize,
    isLoading,
    error,
    fetchVideos,
    deleteVideo,
    refresh,
    setPage,
    clear,
  };
}

// Analysis Hook
export function useAnalysis() {
  const { currentAnalysis, analyses, isLoading, error, setCurrentAnalysis, setAnalyses, addAnalysis, updateAnalysis, removeAnalysis, setLoading, setError, startPolling, stopPolling, clear } = useAnalysisStore();

  const fetchAnalyses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getUserAnalyses();
      setAnalyses(data);
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Error al cargar análisis');
    }
  }, [setAnalyses, setLoading, setError]);

  const fetchAnalysis = useCallback(async (analysisId: string) => {
    setLoading(true);
    try {
      const analysis = await api.getAnalysis(analysisId);
      setCurrentAnalysis(analysis);
      return analysis;
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Error al cargar análisis');
      return null;
    } finally {
      setLoading(false);
    }
  }, [setCurrentAnalysis, setLoading, setError]);

  const startAnalysis = useCallback(async (videoId: string, data: any) => {
    setLoading(true);
    try {
      const analysis = await api.analyzeVideo(videoId, data);
      addAnalysis(analysis);
      return analysis;
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Error al iniciar análisis');
      return null;
    } finally {
      setLoading(false);
    }
  }, [addAnalysis, setLoading, setError]);

  const pollAnalysisStatus = useCallback(async (analysisId: string) => {
    try {
      const status = await api.getAnalysisStatus(analysisId);
      
      // If status changed, fetch full analysis
      if (currentAnalysis?.id === analysisId && status.status !== currentAnalysis.status) {
        const fullAnalysis = await api.getAnalysis(analysisId);
        updateAnalysis(fullAnalysis);
      }
      
      return status;
    } catch (error) {
      console.error('Polling error:', error);
      return null;
    }
  }, [currentAnalysis, updateAnalysis]);

  const watchAnalysis = useCallback((analysisId: string) => {
    startPolling(analysisId, () => pollAnalysisStatus(analysisId));
  }, [startPolling, pollAnalysisStatus]);

  const stopWatching = useCallback(() => {
    stopPolling();
  }, [stopPolling]);

  const deleteAnalysis = useCallback(async (analysisId: string) => {
    try {
      await api.deleteAnalysis(analysisId);
      removeAnalysis(analysisId);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.response?.data?.detail || 'Error al eliminar' };
    }
  }, [removeAnalysis]);

  const compareAnalyses = useCallback(async (analysisId1: string, analysisId2: string) => {
    try {
      return await api.compareAnalyses(analysisId1, analysisId2);
    } catch (error: any) {
      return { error: error.response?.data?.detail || 'Error al comparar' };
    }
  }, []);

  return {
    currentAnalysis,
    analyses,
    isLoading,
    error,
    fetchAnalyses,
    fetchAnalysis,
    startAnalysis,
    watchAnalysis,
    stopWatching,
    deleteAnalysis,
    compareAnalyses,
    clear,
  };
}

// Dashboard Hook
export function useDashboard() {
  const { totalAnalyses, completedAnalyses, averageScore, scoreDistribution, recentScores, isLoading, setStats, setLoading } = useDashboardStore();

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const stats = await api.getAnalysisStats();
      setStats(stats);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    }
  }, [setStats, setLoading]);

  return {
    totalAnalyses,
    completedAnalyses,
    averageScore,
    scoreDistribution,
    recentScores,
    isLoading,
    fetchStats,
  };
}

// Toast Hook
export function useToast() {
  const { toasts, addToast, removeToast } = useUIStore();

  const success = useCallback((message: string) => addToast('success', message), [addToast]);
  const error = useCallback((message: string) => addToast('error', message), [addToast]);
  const info = useCallback((message: string) => addToast('info', message), [addToast]);
  const dismiss = useCallback((id: string) => removeToast(id), [removeToast]);

  return { toasts, success, error, info, dismiss };
}

// Media Query Hook
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    if (media.matches !== matches) {
      setMatches(media.matches);
    }
    const listener = (e: MediaQueryListEvent) => setMatches(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [matches, query]);

  return matches;
}

// Local Storage Hook
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = useCallback((value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error('Error saving to localStorage:', error);
    }
  }, [key, storedValue]);

  return [storedValue, setValue] as const;
}