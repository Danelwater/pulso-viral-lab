import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { User, Video, VideoAnalysis, UploadState, UploadStateInfo, ViralPotentialCategory } from '../types';

// Auth Store
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      setUser: (user) => set({ user, isAuthenticated: !!user, isLoading: false }),
      setLoading: (isLoading) => set({ isLoading }),
      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    {
      name: 'pulso-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

// Video Upload Store
interface VideoUploadState extends UploadStateInfo {
  setState: (state: Partial<UploadStateInfo>) => void;
  reset: () => void;
  setFile: (file: File | null) => void;
  setPreviewUrl: (url: string | null) => void;
  setError: (error: string | null) => void;
  setProgress: (progress: number) => void;
}

const initialUploadState: UploadStateInfo = {
  state: 'empty',
  file: null,
  previewUrl: null,
  error: null,
  progress: 0,
};

export const useVideoUploadStore = create<VideoUploadState>((set) => ({
  ...initialUploadState,
  setState: (newState) => set((state) => ({ ...state, ...newState })),
  reset: () => set(initialUploadState),
  setFile: (file) => set({ file, state: file ? 'selected' : 'empty', error: null }),
  setPreviewUrl: (previewUrl) => set({ previewUrl }),
  setError: (error) => set({ error, state: error ? 'error' : 'empty' }),
  setProgress: (progress) => set({ progress }),
}));

// Video List Store
interface VideoListState {
  videos: Video[];
  total: number;
  page: number;
  pageSize: number;
  isLoading: boolean;
  error: string | null;
  setVideos: (videos: Video[], total: number) => void;
  setPage: (page: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addVideo: (video: Video) => void;
  removeVideo: (videoId: string) => void;
  clear: () => void;
}

export const useVideoListStore = create<VideoListState>((set) => ({
  videos: [],
  total: 0,
  page: 1,
  pageSize: 20,
  isLoading: false,
  error: null,
  setVideos: (videos, total) => set({ videos, total, isLoading: false, error: null }),
  setPage: (page) => set({ page }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error, isLoading: false }),
  addVideo: (video) => set((state) => ({ videos: [video, ...state.videos], total: state.total + 1 })),
  removeVideo: (videoId) => set((state) => ({ videos: state.videos.filter((v) => v.id !== videoId), total: state.total - 1 })),
  clear: () => set({ videos: [], total: 0, page: 1 }),
}));

// Analysis Store
interface AnalysisState {
  currentAnalysis: VideoAnalysis | null;
  analyses: VideoAnalysis[];
  isLoading: boolean;
  error: string | null;
  pollingInterval: NodeJS.Timeout | null;
  setCurrentAnalysis: (analysis: VideoAnalysis | null) => void;
  setAnalyses: (analyses: VideoAnalysis[]) => void;
  addAnalysis: (analysis: VideoAnalysis) => void;
  updateAnalysis: (analysis: VideoAnalysis) => void;
  removeAnalysis: (analysisId: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  startPolling: (analysisId: string, callback: () => Promise<void>) => void;
  stopPolling: () => void;
  clear: () => void;
}

export const useAnalysisStore = create<AnalysisState>((set, get) => ({
  currentAnalysis: null,
  analyses: [],
  isLoading: false,
  error: null,
  pollingInterval: null,
  setCurrentAnalysis: (currentAnalysis) => set({ currentAnalysis }),
  setAnalyses: (analyses) => set({ analyses, isLoading: false, error: null }),
  addAnalysis: (analysis) => set((state) => ({ analyses: [analysis, ...state.analyses] })),
  updateAnalysis: (analysis) => set((state) => ({
    analyses: state.analyses.map((a) => (a.id === analysis.id ? analysis : a)),
    currentAnalysis: state.currentAnalysis?.id === analysis.id ? analysis : state.currentAnalysis,
  })),
  removeAnalysis: (analysisId) => set((state) => ({
    analyses: state.analyses.filter((a) => a.id !== analysisId),
    currentAnalysis: state.currentAnalysis?.id === analysisId ? null : state.currentAnalysis,
  })),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error, isLoading: false }),
  startPolling: (analysisId, callback) => {
    const interval = setInterval(async () => {
      await callback();
      const { currentAnalysis } = get();
      if (currentAnalysis && ['completed', 'failed'].includes(currentAnalysis.status)) {
        get().stopPolling();
      }
    }, 2000);
    set({ pollingInterval: interval });
  },
  stopPolling: () => {
    const { pollingInterval } = get();
    if (pollingInterval) {
      clearInterval(pollingInterval);
      set({ pollingInterval: null });
    }
  },
  clear: () => set({ currentAnalysis: null, analyses: [], isLoading: false, error: null }),
}));

// Dashboard Stats Store
interface DashboardStats {
  totalAnalyses: number;
  completedAnalyses: number;
  averageScore: number;
  scoreDistribution: Record<ViralPotentialCategory, number>;
  recentScores: { score: number; date: string }[];
  isLoading: boolean;
  setStats: (stats: Omit<DashboardStats, 'isLoading' | 'setStats'>) => void;
  setLoading: (loading: boolean) => void;
}

export const useDashboardStore = create<DashboardStats>((set) => ({
  totalAnalyses: 0,
  completedAnalyses: 0,
  averageScore: 0,
  scoreDistribution: {
    low: 0,
    moderate: 0,
    interesting: 0,
    high: 0,
    exceptional: 0,
  },
  recentScores: [],
  isLoading: false,
  setStats: (stats) => set({ ...stats, isLoading: false }),
  setLoading: (isLoading) => set({ isLoading }),
}));

// UI Store
interface UIState {
  sidebarOpen: boolean;
  theme: 'dark' | 'light';
  toasts: { id: string; type: 'success' | 'error' | 'info'; message: string }[];
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleTheme: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
  removeToast: (id: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: false,
      theme: 'dark',
      toasts: [],
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
      addToast: (type, message) => set((state) => ({
        toasts: [...state.toasts, { id: Date.now().toString(), type, message }],
      })),
      removeToast: (id) => set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      })),
    }),
    {
      name: 'pulso-ui',
      storage: createJSONStorage(() => localStorage),
    }
  )
);