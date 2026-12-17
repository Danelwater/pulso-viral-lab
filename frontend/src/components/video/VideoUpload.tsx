import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, X, Video as VideoIcon, CheckCircle, AlertCircle, Loader2, File, Trash2, RotateCcw } from 'lucide-react';
import { cn } from '../../utils';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { formatFileSize, formatDuration, createObjectUrl, revokeObjectUrl } from '../../utils';

interface VideoUploadProps {
  onVideoReady?: (file: File, previewUrl: string) => void;
  onAnalyze?: (videoId: string) => void;
  videoId?: string;
  initialState?: 'empty' | 'selected' | 'ready' | 'analyzing' | 'complete' | 'error';
  disabled?: boolean;
  showAnalyzeButton?: boolean;
  analyzeButtonText?: string;
  className?: string;
}

export function VideoUpload({
  onVideoReady,
  onAnalyze,
  videoId,
  initialState = 'empty',
  disabled = false,
  showAnalyzeButton = true,
  analyzeButtonText = 'Analizar vídeo',
  className,
}: VideoUploadProps) {
  const [state, setState] = useState<'empty' | 'selecting' | 'selected' | 'ready' | 'analyzing' | 'complete' | 'error'>(
    initialState
  );
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isSelectingRef = useRef(false);
  const objectUrlRef = useRef<string | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        revokeObjectUrl(objectUrlRef.current);
      }
    };
  }, []);

  // Handle video metadata loaded
  const handleVideoLoadedMetadata = useCallback(() => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  }, []);

  // Handle file selection - CRITICAL for iOS Safari
  const handleFileSelect = useCallback((selectedFile: File | null) => {
    if (!selectedFile) {
      reset();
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

    if (!allowedTypes.includes(selectedFile.type)) {
      setError('Formato no soportado. Usa MP4, MOV, AVI, MKV o WebM.');
      setState('error');
      return;
    }

    // Validate file size (500MB)
    const maxSize = 500 * 1024 * 1024;
    if (selectedFile.size > maxSize) {
      setError('El archivo es demasiado grande. Máximo 500MB.');
      setState('error');
      return;
    }

    // Revoke previous object URL
    if (objectUrlRef.current) {
      revokeObjectUrl(objectUrlRef.current);
    }

    // Create new preview URL
    const url = createObjectUrl(selectedFile);
    objectUrlRef.current = url;

    setFile(selectedFile);
    setPreviewUrl(url);
    setError(null);
    setState('selected');
    setUploadProgress(0);

    if (onVideoReady) {
      onVideoReady(selectedFile, url);
    }
  }, [onVideoReady]);

  // Open file picker - CRITICAL: Must be direct user interaction for iOS Safari
  const openFilePicker = useCallback(() => {
    if (disabled || isSelectingRef.current) return;
    
    isSelectingRef.current = true;
    setState('selecting');
    
    // Use requestAnimationFrame to ensure we're in user interaction context
    requestAnimationFrame(() => {
      fileInputRef.current?.click();
    });
  }, [disabled]);

  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0] || null;
    handleFileSelect(selectedFile);
    // Reset input value to allow selecting same file again
    if (event.target) {
      event.target.value = '';
    }
    isSelectingRef.current = false;
  }, [handleFileSelect]);

  const reset = useCallback(() => {
    if (objectUrlRef.current) {
      revokeObjectUrl(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setFile(null);
    setPreviewUrl(null);
    setError(null);
    setState('empty');
    setUploadProgress(0);
    setDuration(null);
  }, []);

  const removeVideo = useCallback(() => {
    reset();
  }, [reset]);

  const handleAnalyze = useCallback(() => {
    if (videoId && onAnalyze) {
      setState('analyzing');
      onAnalyze(videoId);
    }
  }, [videoId, onAnalyze]);

  const retry = useCallback(() => {
    setError(null);
    if (file) {
      setState('selected');
    } else {
      setState('empty');
    }
  }, [file]);

  // Get state-specific classes
  const getDropzoneClasses = () => {
    const base = 'relative border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300';
    
    switch (state) {
      case 'selecting':
        return cn(base, 'border-pulso-lime bg-pulso-lime/5 animate-pulse-soft');
      case 'selected':
        return cn(base, 'border-pulso-lime/50 bg-pulso-lime/5');
      case 'ready':
        return cn(base, 'border-pulso-success/50 bg-pulso-success/5');
      case 'analyzing':
        return cn(base, 'border-pulso-violet/50 bg-pulso-violet/5 animate-pulse-soft');
      case 'complete':
        return cn(base, 'border-pulso-success bg-pulso-success/10');
      case 'error':
        return cn(base, 'border-pulso-error bg-pulso-error/5');
      default:
        return cn(base, 'border-pulso-border hover:border-pulso-borderLight');
    }
  };

  const getDropzoneContent = () => {
    if (state === 'empty' || state === 'selecting') {
      return (
        <div className="space-y-4">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-pulso-bgSecondary flex items-center justify-center">
            <Upload className="w-8 h-8 text-pulso-textMuted" />
          </div>
          <div>
            <p className="text-lg font-medium text-pulso-textPrimary">
              {state === 'selecting' ? 'Abriendo selector...' : 'Seleccionar vídeo'}
            </p>
            <p className="text-sm text-pulso-textMuted mt-1">
              MP4, MOV, AVI, MKV, WebM · Máx. 500MB
            </p>
          </div>
          <Button
            variant="primary"
            onClick={openFilePicker}
            disabled={disabled || state === 'selecting'}
            className="mt-4"
          >
            <File className="w-4 h-4" />
            {state === 'selecting' ? 'Seleccionando...' : 'Elegir archivo'}
          </Button>
        </div>
      );
    }

    if (previewUrl && file) {
      return (
        <div className="space-y-4">
          {/* Video Preview */}
          <div className="video-preview rounded-xl overflow-hidden bg-pulso-bgSecondary">
            <video
              ref={videoRef}
              src={previewUrl}
              controls
              className="w-full"
              onLoadedMetadata={handleVideoLoadedMetadata}
              preload="metadata"
            />
          </div>

          {/* File Info */}
          <div className="text-left space-y-3 p-4 bg-pulso-bgSecondary rounded-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <VideoIcon className="w-5 h-5 text-pulso-lime" />
                <div>
                  <p className="font-medium text-pulso-textPrimary truncate max-w-[200px]">
                    {file.name}
                  </p>
                  <p className="text-sm text-pulso-textMuted">
                    {formatFileSize(file.size)} • {file.type}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={removeVideo}
                aria-label="Eliminar vídeo"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            {duration && (
              <div className="flex items-center gap-4 text-sm text-pulso-textSecondary">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-pulso-lime" />
                  Duración: {formatDuration(duration)}
                </span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              variant="ghost"
              onClick={openFilePicker}
              disabled={disabled || state === 'analyzing'}
              className="flex-1"
            >
              <RotateCcw className="w-4 h-4" />
              Cambiar vídeo
            </Button>
            
            {showAnalyzeButton && state === 'selected' && (
              <Button
                variant="primary"
                onClick={handleAnalyze}
                disabled={disabled}
                className="flex-1"
                size="lg"
              >
                <VideoIcon className="w-4 h-4" />
                {analyzeButtonText}
              </Button>
            )}

            {state === 'ready' && (
              <Badge variant="success" dot>
                Listo para analizar
              </Badge>
            )}

            {state === 'analyzing' && (
              <Button variant="violet" disabled className="flex-1">
                <Loader2 className="w-4 h-4 animate-spin" />
                Analizando...
              </Button>
            )}

            {state === 'complete' && (
              <Badge variant="success" dot>
                Análisis completado
              </Badge>
            )}

            {state === 'error' && (
              <Button variant="danger" onClick={retry} className="flex-1">
                <RotateCcw className="w-4 h-4" />
                Reintentar
              </Button>
            )}
          </div>

          {error && (
            <div className="p-3 bg-pulso-error/10 border border-pulso-error/20 rounded-lg text-pulso-error text-sm" role="alert">
              <AlertCircle className="w-4 h-4 inline-block mr-2" />
              {error}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <Card variant="hover" className={cn('overflow-hidden', className)}>
      {/* Dropzone Area */}
      <div
        className={getDropzoneClasses()}
        onClick={state === 'empty' || state === 'selected' ? openFilePicker : undefined}
        role={state === 'empty' || state === 'selected' ? 'button' : undefined}
        tabIndex={state === 'empty' || state === 'selected' ? 0 : undefined}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && (state === 'empty' || state === 'selected')) {
            e.preventDefault();
            openFilePicker();
          }
        }}
        aria-label={state === 'empty' ? 'Seleccionar vídeo' : state === 'selected' ? 'Cambiar vídeo' : undefined}
      >
        {/* Hidden file input - CRITICAL for iOS Safari */}
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          onChange={handleInputChange}
          disabled={disabled}
          aria-hidden="true"
          tabIndex={-1}
        />
        
        {getDropzoneContent()}
      </div>

      {/* Upload Progress */}
      {uploadProgress > 0 && uploadProgress < 100 && state !== 'analyzing' && (
        <div className="p-4 border-t border-pulso-border">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-pulso-textSecondary">Subiendo...</span>
            <span className="text-pulso-lime font-medium">{uploadProgress}%</span>
          </div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Analyze Progress */}
      {state === 'analyzing' && (
        <div className="p-4 border-t border-pulso-border">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-pulso-textSecondary">Analizando vídeo...</span>
            <Loader2 className="w-4 h-4 text-pulso-violet animate-spin" />
          </div>
          <div className="progress-bar">
            <div className="progress-fill animate-pulse" style={{ width: '100%' }} />
          </div>
        </div>
      )}
    </Card>
  );
}