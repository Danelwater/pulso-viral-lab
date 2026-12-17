// API Types
export interface User {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
  is_superuser: boolean;
  created_at: string;
  updated_at: string;
  last_login: string | null;
}

export interface Token {
  access_token: string;
  token_type: string;
  expires_in: number;
}

// Video Types
export interface Video {
  id: string;
  filename: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  duration: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  title: string | null;
  description: string | null;
  platform: string | null;
  creator_handle: string | null;
  creator_followers: number | null;
  is_processed: boolean;
  processing_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface VideoUploadResponse {
  video_id: string;
  filename: string;
  file_size: number;
  mime_type: string;
  status: string;
  message: string;
}

export interface VideoListResponse {
  videos: Video[];
  total: number;
  page: number;
  page_size: number;
}

// Analysis Types
export type AnalysisStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface VideoAnalysis {
  id: string;
  video_id: string;
  status: AnalysisStatus;
  overall_score: number | null;
  hook_score: number | null;
  retention_score: number | null;
  narrative_score: number | null;
  clarity_score: number | null;
  originality_score: number | null;
  emotional_score: number | null;
  shareability_score: number | null;
  audience_fit_score: number | null;
  confidence: number | null;
  viral_potential_category: string | null;
  visual_analysis: VisualAnalysis | null;
  audio_analysis: AudioAnalysis | null;
  transcription: string | null;
  hook_analysis: HookAnalysis | null;
  retention_analysis: RetentionAnalysis | null;
  engagement_analysis: EngagementAnalysis | null;
  recommendations: Recommendation[];
  comparison_patterns: ComparisonPattern[];
  model_version: string | null;
  processing_time: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface AnalysisStatusResponse {
  analysis_id: string;
  video_id: string;
  status: AnalysisStatus;
  progress: number | null;
  current_step: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

// Detailed Analysis Types
export interface VisualAnalysis {
  scene_changes: number;
  movement_score: number;
  visual_rhythm_score: number;
  image_quality_score: number;
  composition_score: number;
  person_detected: boolean;
  text_overlay_detected: boolean;
  attention_elements: string[];
  first_seconds_changes: number;
  dominant_colors: string[];
  brightness_variation: number;
}

export interface AudioAnalysis {
  has_voice: boolean;
  has_music: boolean;
  silence_ratio: number;
  volume_changes: number;
  rhythm_score: number;
  audio_quality_score: number;
  sync_score: number;
  speech_rate: number | null;
  music_genre: string | null;
}

export interface HookAnalysis {
  hook_type: 'curiosity' | 'surprise' | 'question' | 'promise' | 'conflict' | 'visual_impact' | 'story' | 'none' | null;
  hook_strength: number;
  first_frame_impact: number;
  first_words: string | null;
  first_sentence: string | null;
  curiosity_score: number;
  surprise_score: number;
  promise_score: number;
  delivers_on_promise: boolean;
  visual_hook_score: number;
  audio_hook_score: number;
}

export interface RetentionAnalysis {
  intro_speed_score: number;
  dead_zones: DeadZone[];
  repetition_score: number;
  rhythm_changes: number;
  narrative_progression_score: number;
  anticipation_score: number;
  payoff_score: number;
  dropout_risk_segments: DeadZone[];
  estimated_retention_curve: number[];
}

export interface DeadZone {
  start: number;
  end: number;
  reason: string;
}

export interface EngagementAnalysis {
  comment_potential: number;
  share_potential: number;
  save_potential: number;
  reaction_potential: number;
  debate_potential: number;
  identification_potential: number;
  explicit_cta: boolean;
  genuine_conversation_triggers: string[];
}

export interface Recommendation {
  id: string;
  category: 'hook' | 'retention' | 'engagement' | 'technical' | 'content';
  priority: 'high' | 'medium' | 'low';
  problem: string;
  why_it_hurts: string;
  solution: string;
  example: string;
  estimated_impact: number;
}

export interface ComparisonPattern {
  pattern_name: string;
  description: string;
  similarity_score: number;
  reference_videos: number;
  key_elements: string[];
}

// UI State Types
export type UploadState = 
  | 'empty' 
  | 'selecting' 
  | 'selected' 
  | 'ready' 
  | 'analyzing' 
  | 'complete' 
  | 'error';

export interface UploadStateInfo {
  state: UploadState;
  file: File | null;
  previewUrl: string | null;
  error: string | null;
  progress: number;
}

// API Request Types
export interface VideoAnalysisRequest {
  video_id: string;
  title?: string;
  description?: string;
  platform?: 'tiktok' | 'instagram' | 'youtube';
  creator_handle?: string;
  creator_followers?: number;
}

// Score Categories
export type ViralPotentialCategory = 'low' | 'moderate' | 'interesting' | 'high' | 'exceptional';

export const VIRAL_CATEGORIES: Record<ViralPotentialCategory, { label: string; color: string; range: string }> = {
  low: { label: 'Potencial bajo', color: 'text-pulso-error', range: '0-39' },
  moderate: { label: 'Potencial moderado', color: 'text-pulso-warning', range: '40-59' },
  interesting: { label: 'Potencial interesante', color: 'text-pulso-info', range: '60-74' },
  high: { label: 'Potencial alto', color: 'text-pulso-lime', range: '75-89' },
  exceptional: { label: 'Potencial excepcional', color: 'text-pulso-violet', range: '90-100' },
};

// Recommendation Categories
export const RECOMMENDATION_CATEGORIES = {
  hook: { label: 'Gancho', icon: 'target', color: 'text-pulso-violet' },
  retention: { label: 'Retención', icon: 'timer', color: 'text-pulso-lime' },
  engagement: { label: 'Interacción', icon: 'message-circle', color: 'text-pulso-info' },
  technical: { label: 'Técnico', icon: 'settings', color: 'text-pulso-warning' },
  content: { label: 'Contenido', icon: 'file-text', color: 'text-pulso-textSecondary' },
} as const;

// Priority Colors
export const PRIORITY_COLORS = {
  high: 'text-pulso-error border-pulso-error/50',
  medium: 'text-pulso-warning border-pulso-warning/50',
  low: 'text-pulso-info border-pulso-info/50',
} as const;