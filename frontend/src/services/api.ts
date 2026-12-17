import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { Token, Video, VideoUploadResponse, VideoListResponse, VideoAnalysisRequest, VideoAnalysis, AnalysisStatusResponse, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

class ApiClient {
  private client: AxiosInstance;
  private accessToken: string | null = null;
  private refreshPromise: Promise<string> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true, // For cookie-based auth
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.accessToken) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          
          try {
            const newToken = await this.refreshToken();
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return this.client(originalRequest);
          } catch {
            this.clearAuth();
            window.location.href = '/login';
            return Promise.reject(error);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  setAccessToken(token: string | null) {
    this.accessToken = token;
    if (token) {
      localStorage.setItem('access_token', token);
    } else {
      localStorage.removeItem('access_token');
    }
  }

  getAccessToken(): string | null {
    if (!this.accessToken) {
      this.accessToken = localStorage.getItem('access_token');
    }
    return this.accessToken;
  }

  clearAuth() {
    this.accessToken = null;
    localStorage.removeItem('access_token');
  }

  private async refreshToken(): Promise<string> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true });
      const { access_token } = response.data;
      this.setAccessToken(access_token);
      return access_token;
    })();

    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  // Auth
  async register(email: string, password: string, fullName?: string): Promise<User> {
    const response = await this.client.post('/auth/register', { email, password, full_name: fullName });
    return response.data;
  }

  async login(email: string, password: string): Promise<Token> {
    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);
    
    const response = await this.client.post('/auth/login', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    
    const { access_token, expires_in } = response.data;
    this.setAccessToken(access_token);
    return response.data;
  }

  async logout(): Promise<void> {
    await this.client.post('/auth/logout');
    this.clearAuth();
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.client.get('/auth/me');
    return response.data;
  }

  // Videos
  async uploadVideo(file: File, onProgress?: (progress: number) => void): Promise<VideoUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.client.post('/videos/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    });
    return response.data;
  }

  async getVideos(page = 1, pageSize = 20): Promise<VideoListResponse> {
    const response = await this.client.get('/videos', { params: { page, page_size: pageSize } });
    return response.data;
  }

  async getVideo(videoId: string): Promise<Video> {
    const response = await this.client.get(`/videos/${videoId}`);
    return response.data;
  }

  async deleteVideo(videoId: string): Promise<void> {
    await this.client.delete(`/videos/${videoId}`);
  }

  async analyzeVideo(videoId: string, data: VideoAnalysisRequest): Promise<VideoAnalysis> {
    const response = await this.client.post(`/videos/${videoId}/analyze`, data);
    return response.data;
  }

  async getVideoAnalyses(videoId: string): Promise<VideoAnalysis[]> {
    const response = await this.client.get(`/videos/${videoId}/analyses`);
    return response.data;
  }

  async getAnalysis(analysisId: string): Promise<VideoAnalysis> {
    const response = await this.client.get(`/videos/analyses/${analysisId}`);
    return response.data;
  }

  async getAnalysisStatus(analysisId: string): Promise<AnalysisStatusResponse> {
    const response = await this.client.get(`/videos/analyses/${analysisId}/status`);
    return response.data;
  }

  // Analyses
  async getUserAnalyses(page = 1, pageSize = 20, status?: string): Promise<VideoAnalysis[]> {
    const response = await this.client.get('/analyses', { params: { page, page_size: pageSize, status_filter: status } });
    return response.data;
  }

  async getAnalysisStats(): Promise<{
    total_analyses: number;
    completed_analyses: number;
    average_score: number;
    score_distribution: Record<string, number>;
    recent_scores: { score: number; date: string }[];
  }> {
    const response = await this.client.get('/analyses/stats');
    return response.data;
  }

  async deleteAnalysis(analysisId: string): Promise<void> {
    await this.client.delete(`/analyses/${analysisId}`);
  }

  async compareAnalyses(analysisId1: string, analysisId2: string): Promise<any> {
    const response = await this.client.post('/analyses/compare', {
      analysis_id_1: analysisId1,
      analysis_id_2: analysisId2,
    });
    return response.data;
  }

  // User
  async updateProfile(data: { full_name?: string }): Promise<User> {
    const response = await this.client.patch('/users/me', data);
    return response.data;
  }

  async deleteAccount(): Promise<void> {
    await this.client.delete('/users/me');
    this.clearAuth();
  }
}

export const api = new ApiClient();