import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatDistanceToNow, format } from 'date-fns';
import { es } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function formatDuration(seconds: number | null): string {
  if (!seconds) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatRelativeTime(dateString: string): string {
  try {
    return formatDistanceToNow(new Date(dateString), { addSuffix: true, locale: es });
  } catch {
    return '—';
  }
}

export function formatDate(dateString: string): string {
  try {
    return format(new Date(dateString), 'dd MMM yyyy', { locale: es });
  } catch {
    return '—';
  }
}

export function getScoreColor(score: number): string {
  if (score >= 90) return 'text-pulso-violet';
  if (score >= 75) return 'text-pulso-lime';
  if (score >= 60) return 'text-pulso-info';
  if (score >= 40) return 'text-pulso-warning';
  return 'text-pulso-error';
}

export function getScoreBg(score: number): string {
  if (score >= 90) return 'bg-pulso-violet/20';
  if (score >= 75) return 'bg-pulso-lime/20';
  if (score >= 60) return 'bg-pulso-info/20';
  if (score >= 40) return 'bg-pulso-warning/20';
  return 'bg-pulso-error/20';
}

export function getCategoryInfo(category: string) {
  const categories: Record<string, { label: string; color: string; bg: string }> = {
    low: { label: 'Potencial bajo', color: 'text-pulso-error', bg: 'bg-pulso-error/20' },
    moderate: { label: 'Potencial moderado', color: 'text-pulso-warning', bg: 'bg-pulso-warning/20' },
    interesting: { label: 'Potencial interesante', color: 'text-pulso-info', bg: 'bg-pulso-info/20' },
    high: { label: 'Potencial alto', color: 'text-pulso-lime', bg: 'bg-pulso-lime/20' },
    exceptional: { label: 'Potencial excepcional', color: 'text-pulso-violet', bg: 'bg-pulso-violet/20' },
  };
  return categories[category] || { label: category, color: 'text-pulso-textMuted', bg: 'bg-pulso-border' };
}

export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    high: 'text-pulso-error border-pulso-error/50 bg-pulso-error/10',
    medium: 'text-pulso-warning border-pulso-warning/50 bg-pulso-warning/10',
    low: 'text-pulso-info border-pulso-info/50 bg-pulso-info/10',
  };
  return colors[priority] || colors.low;
}

export function getCategoryIcon(category: string): string {
  const icons: Record<string, string> = {
    hook: 'target',
    retention: 'timer',
    engagement: 'message-circle',
    technical: 'settings',
    content: 'file-text',
  };
  return icons[category] || 'help-circle';
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function isValidVideoFile(file: File): boolean {
  const allowedTypes = [
    'video/mp4',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',
    'video/webm',
  ];
  return allowedTypes.includes(file.type);
}

export function createObjectUrl(file: File): string {
  return URL.createObjectURL(file);
}

export function revokeObjectUrl(url: string): void {
  URL.revokeObjectURL(url);
}