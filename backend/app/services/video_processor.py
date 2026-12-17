import os
import cv2
import ffmpeg
import librosa
import numpy as np
from typing import Dict, List, Optional, Tuple
from pathlib import Path
import tempfile
import logging
import asyncio
from concurrent.futures import ThreadPoolExecutor

logger = logging.getLogger(__name__)


class VideoProcessor:
    """Handles video processing: frame extraction, audio extraction, metadata."""

    def __init__(self, max_frames: int = 30, sample_rate: int = 16000):
        self.max_frames = max_frames
        self.sample_rate = sample_rate
        self.executor = ThreadPoolExecutor(max_workers=2)

    async def get_video_info(self, video_path: str) -> Dict:
        """Extract video metadata using ffprobe."""
        try:
            probe = ffmpeg.probe(video_path)
            video_stream = next((s for s in probe['streams'] if s['codec_type'] == 'video'), None)
            audio_stream = next((s for s in probe['streams'] if s['codec_type'] == 'audio'), None)

            if not video_stream:
                raise ValueError("No video stream found")

            duration = float(probe['format'].get('duration', 0))
            width = video_stream.get('width', 0)
            height = video_stream.get('height', 0)
            fps_str = video_stream.get('r_frame_rate', '30/1')
            num, den = map(int, fps_str.split('/'))
            fps = num / den if den else 30

            return {
                "duration": duration,
                "width": width,
                "height": height,
                "fps": fps,
                "has_audio": audio_stream is not None,
                "audio_codec": audio_stream.get('codec_name') if audio_stream else None,
                "video_codec": video_stream.get('codec_name'),
                "bitrate": int(probe['format'].get('bit_rate', 0)),
            }
        except Exception as e:
            logger.error(f"Error getting video info: {e}")
            raise

    async def extract_frames(
        self, 
        video_path: str, 
        timestamps: Optional[List[float]] = None,
        max_frames: Optional[int] = None
    ) -> List[np.ndarray]:
        """Extract frames at specific timestamps or uniformly distributed."""
        max_frames = max_frames or self.max_frames
        
        def _extract():
            cap = cv2.VideoCapture(video_path)
            if not cap.isOpened():
                raise ValueError(f"Could not open video: {video_path}")

            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            fps = cap.get(cv2.CAP_PROP_FPS)
            duration = total_frames / fps if fps > 0 else 0

            frames = []
            
            if timestamps:
                # Extract at specific timestamps
                for ts in timestamps:
                    if ts > duration:
                        continue
                    frame_num = int(ts * fps)
                    cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num)
                    ret, frame = cap.read()
                    if ret:
                        frames.append(frame)
            else:
                # Uniformly distributed frames
                indices = np.linspace(0, total_frames - 1, min(max_frames, total_frames), dtype=int)
                for idx in indices:
                    cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
                    ret, frame = cap.read()
                    if ret:
                        frames.append(frame)

            cap.release()
            return frames

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self.executor, _extract)

    async def extract_audio(self, video_path: str, output_path: Optional[str] = None) -> str:
        """Extract audio from video as WAV file."""
        if output_path is None:
            output_path = tempfile.mktemp(suffix='.wav')

        def _extract():
            try:
                (
                    ffmpeg
                    .input(video_path)
                    .output(output_path, acodec='pcm_s16le', ar=self.sample_rate, ac=1)
                    .overwrite_output()
                    .run(quiet=True, capture_stdout=True, capture_stderr=True)
                )
                return output_path
            except ffmpeg.Error as e:
                logger.error(f"Audio extraction failed: {e.stderr.decode()}")
                raise

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self.executor, _extract)

    async def analyze_audio(self, audio_path: str) -> Dict:
        """Analyze audio features using librosa."""
        def _analyze():
            try:
                y, sr = librosa.load(audio_path, sr=self.sample_rate)
                
                if len(y) == 0:
                    return self._empty_audio_analysis()

                # Basic features
                duration = len(y) / sr
                rms = librosa.feature.rms(y=y)[0]
                silence_threshold = 0.01 * np.max(rms)
                silence_ratio = np.sum(rms < silence_threshold) / len(rms)

                # Tempo and rhythm
                tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
                
                # Spectral features
                spectral_centroids = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
                spectral_rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr)[0]
                zero_crossings = librosa.feature.zero_crossing_rate(y)[0]

                # Volume changes
                volume_changes = np.sum(np.diff(rms) > 0.1 * np.std(rms))

                # Voice detection (simple heuristic)
                has_voice = self._detect_voice(y, sr)
                has_music = not has_voice and tempo > 60  # heuristic

                return {
                    "duration": duration,
                    "has_voice": has_voice,
                    "has_music": has_music,
                    "silence_ratio": float(silence_ratio),
                    "volume_changes": int(volume_changes),
                    "tempo": float(tempo),
                    "avg_volume": float(np.mean(rms)),
                    "volume_std": float(np.std(rms)),
                    "spectral_centroid_mean": float(np.mean(spectral_centroids)),
                    "spectral_rolloff_mean": float(np.mean(spectral_rolloff)),
                    "zero_crossing_rate_mean": float(np.mean(zero_crossings)),
                }
            except Exception as e:
                logger.error(f"Audio analysis failed: {e}")
                return self._empty_audio_analysis()

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self.executor, _analyze)

    def _detect_voice(self, y: np.ndarray, sr: int) -> bool:
        """Simple voice detection based on spectral features."""
        try:
            # MFCCs for voice detection
            mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
            mfcc_var = np.var(mfccs, axis=1)
            # Voice typically has higher variance in lower MFCCs
            voice_score = np.mean(mfcc_var[:4]) / (np.mean(mfcc_var[4:]) + 1e-6)
            return voice_score > 1.5
        except:
            return False

    def _empty_audio_analysis(self) -> Dict:
        return {
            "duration": 0,
            "has_voice": False,
            "has_music": False,
            "silence_ratio": 1.0,
            "volume_changes": 0,
            "tempo": 0,
            "avg_volume": 0,
            "volume_std": 0,
            "spectral_centroid_mean": 0,
            "spectral_rolloff_mean": 0,
            "zero_crossing_rate_mean": 0,
        }

    async def transcribe_audio(self, audio_path: str, model_name: str = "base") -> str:
        """Transcribe audio using Whisper."""
        try:
            import whisper
            model = whisper.load_model(model_name)
            
            def _transcribe():
                result = model.transcribe(audio_path, fp16=False)
                return result["text"].strip()

            loop = asyncio.get_event_loop()
            return await loop.run_in_executor(self.executor, _transcribe)
        except Exception as e:
            logger.error(f"Transcription failed: {e}")
            return ""

    async def analyze_visual(self, frames: List[np.ndarray], video_info: Dict) -> Dict:
        """Analyze visual features from extracted frames."""
        def _analyze():
            if not frames:
                return self._empty_visual_analysis()

            try:
                # Scene changes detection
                scene_changes = self._detect_scene_changes(frames)
                
                # Movement analysis
                movement_score = self._analyze_movement(frames)
                
                # Visual rhythm (based on frame differences)
                rhythm_score = self._analyze_visual_rhythm(frames)
                
                # Image quality
                quality_score = self._analyze_image_quality(frames)
                
                # Composition
                composition_score = self._analyze_composition(frames)
                
                # Person detection
                person_detected = self._detect_person(frames)
                
                # Text overlay detection
                text_detected = self._detect_text_overlay(frames)
                
                # Attention elements
                attention_elements = self._detect_attention_elements(frames)
                
                # First seconds changes
                first_seconds_frames = frames[:min(5, len(frames))]
                first_changes = self._detect_scene_changes(first_seconds_frames)
                
                # Dominant colors
                dominant_colors = self._get_dominant_colors(frames)
                
                # Brightness variation
                brightness_var = self._analyze_brightness_variation(frames)

                return {
                    "scene_changes": scene_changes,
                    "movement_score": movement_score,
                    "visual_rhythm_score": rhythm_score,
                    "image_quality_score": quality_score,
                    "composition_score": composition_score,
                    "person_detected": person_detected,
                    "text_overlay_detected": text_detected,
                    "attention_elements": attention_elements,
                    "first_seconds_changes": first_changes,
                    "dominant_colors": dominant_colors,
                    "brightness_variation": brightness_var,
                }
            except Exception as e:
                logger.error(f"Visual analysis failed: {e}")
                return self._empty_visual_analysis()

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self.executor, _analyze)

    def _detect_scene_changes(self, frames: List[np.ndarray], threshold: float = 0.3) -> int:
        """Detect scene changes using histogram comparison."""
        if len(frames) < 2:
            return 0
        
        changes = 0
        prev_hist = None
        
        for frame in frames:
            hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [50, 60], [0, 180, 0, 256])
            cv2.normalize(hist, hist)
            
            if prev_hist is not None:
                correlation = cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL)
                if correlation < (1 - threshold):
                    changes += 1
            prev_hist = hist
            
        return changes

    def _analyze_movement(self, frames: List[np.ndarray]) -> float:
        """Analyze movement using optical flow."""
        if len(frames) < 2:
            return 0.0
        
        total_flow = 0
        count = 0
        
        for i in range(1, min(len(frames), 10)):  # Sample first 10 frame pairs
            prev_gray = cv2.cvtColor(frames[i-1], cv2.COLOR_BGR2GRAY)
            curr_gray = cv2.cvtColor(frames[i], cv2.COLOR_BGR2GRAY)
            
            flow = cv2.calcOpticalFlowFarneback(prev_gray, curr_gray, None, 0.5, 3, 15, 3, 5, 1.2, 0)
            magnitude = np.sqrt(flow[..., 0]**2 + flow[..., 1]**2)
            total_flow += np.mean(magnitude)
            count += 1
        
        avg_flow = total_flow / count if count > 0 else 0
        # Normalize to 0-100 (typical max flow ~50 for fast movement)
        return min(100, avg_flow * 2)

    def _analyze_visual_rhythm(self, frames: List[np.ndarray]) -> float:
        """Analyze visual rhythm based on frame-to-frame differences."""
        if len(frames) < 3:
            return 50.0
        
        diffs = []
        for i in range(1, len(frames)):
            diff = cv2.absdiff(frames[i-1], frames[i])
            diffs.append(np.mean(diff))
        
        if not diffs:
            return 50.0
        
        # Rhythm is high when there are regular peaks in differences
        diffs = np.array(diffs)
        rhythm_score = np.std(diffs) / (np.mean(diffs) + 1e-6) * 20
        return min(100, max(0, rhythm_score * 10))

    def _analyze_image_quality(self, frames: List[np.ndarray]) -> float:
        """Analyze image quality using Laplacian variance (blur detection)."""
        if not frames:
            return 0.0
        
        scores = []
        for frame in frames[:10]:  # Sample frames
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
            # Normalize: typical sharp image > 100, blurry < 50
            score = min(100, laplacian_var)
            scores.append(score)
        
        return np.mean(scores) if scores else 0.0

    def _analyze_composition(self, frames: List[np.ndarray]) -> float:
        """Analyze composition using rule of thirds and balance."""
        if not frames:
            return 50.0
        
        scores = []
        for frame in frames[:5]:
            h, w = frame.shape[:2]
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            
            # Rule of thirds: check if interesting content aligns with thirds lines
            thirds_h = [h // 3, 2 * h // 3]
            thirds_w = [w // 3, 2 * w // 3]
            
            # Edge detection
            edges = cv2.Canny(gray, 50, 150)
            
            # Check edge density at thirds lines
            thirds_score = 0
            for line_h in thirds_h:
                thirds_score += np.sum(edges[line_h-2:line_h+2, :])
            for line_w in thirds_w:
                thirds_score += np.sum(edges[:, line_w-2:line_w+2])
            
            # Balance: left vs right, top vs bottom
            left_weight = np.sum(edges[:, :w//2])
            right_weight = np.sum(edges[:, w//2:])
            balance = 1 - abs(left_weight - right_weight) / (left_weight + right_weight + 1e-6)
            
            scores.append(min(100, thirds_score / 1000 + balance * 50))
        
        return np.mean(scores) if scores else 50.0

    def _detect_person(self, frames: List[np.ndarray]) -> bool:
        """Detect if person is present using simple heuristic (face detection would be better)."""
        # Simple skin color detection in HSV
        for frame in frames[:10]:
            hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
            # Skin color range in HSV
            lower_skin = np.array([0, 20, 70], dtype=np.uint8)
            upper_skin = np.array([20, 255, 255], dtype=np.uint8)
            mask = cv2.inRange(hsv, lower_skin, upper_skin)
            skin_ratio = np.sum(mask > 0) / (frame.shape[0] * frame.shape[1])
            if skin_ratio > 0.05:  # More than 5% skin-colored pixels
                return True
        return False

    def _detect_text_overlay(self, frames: List[np.ndarray]) -> bool:
        """Detect text overlay using EAST or simple edge density."""
        # Simple heuristic: high frequency horizontal edges suggest text
        for frame in frames[:10]:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            edges = cv2.Canny(gray, 50, 150)
            horizontal_edges = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
            horizontal_density = np.mean(np.abs(horizontal_edges))
            if horizontal_density > 30:  # Threshold for text-like patterns
                return True
        return False

    def _detect_attention_elements(self, frames: List[np.ndarray]) -> List[str]:
        """Detect elements that capture attention."""
        elements = []
        for frame in frames[:10]:
            hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
            
            # Bright colors
            saturation = hsv[:, :, 1]
            if np.mean(saturation) > 100:
                elements.append("high_saturation")
            
            # High contrast
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            contrast = np.std(gray)
            if contrast > 60:
                elements.append("high_contrast")
            
            # Motion blur (indicates action)
            laplacian = cv2.Laplacian(gray, cv2.CV_64F).var()
            if laplacian < 20:
                elements.append("motion_blur")
        
        return list(set(elements))

    def _get_dominant_colors(self, frames: List[np.ndarray], k: int = 3) -> List[str]:
        """Get dominant colors from frames."""
        from sklearn.cluster import KMeans
        
        # Sample pixels from frames
        pixels = []
        for frame in frames[:5]:
            small = cv2.resize(frame, (50, 50))
            pixels.append(small.reshape(-1, 3))
        
        if not pixels:
            return []
        
        all_pixels = np.vstack(pixels)
        all_pixels = all_pixels[np.random.choice(len(all_pixels), min(1000, len(all_pixels)), replace=False)]
        
        kmeans = KMeans(n_clusters=min(k, len(all_pixels)), n_init=3, random_state=42)
        kmeans.fit(all_pixels)
        
        colors = []
        for center in kmeans.cluster_centers_:
            r, g, b = map(int, center)
            colors.append(f"#{r:02x}{g:02x}{b:02x}")
        
        return colors

    def _analyze_brightness_variation(self, frames: List[np.ndarray]) -> float:
        """Analyze brightness variation across frames."""
        if not frames:
            return 0.0
        
        brightness = []
        for frame in frames:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            brightness.append(np.mean(gray))
        
        return float(np.std(brightness))

    def _empty_visual_analysis(self) -> Dict:
        return {
            "scene_changes": 0,
            "movement_score": 0,
            "visual_rhythm_score": 0,
            "image_quality_score": 0,
            "composition_score": 0,
            "person_detected": False,
            "text_overlay_detected": False,
            "attention_elements": [],
            "first_seconds_changes": 0,
            "dominant_colors": [],
            "brightness_variation": 0,
        }

    def cleanup(self):
        """Cleanup resources."""
        self.executor.shutdown(wait=True)