"""
Viral score predictor that bridges video analysis features to ML model.
"""

import logging
from typing import Dict, List, Optional, Any
import numpy as np

from app.ml.model_loader import get_model_loader, ModelLoader
from app.schemas.analysis import (
    AnalysisResult,
    VisualAnalysis,
    AudioAnalysis,
    HookAnalysis,
    RetentionAnalysis,
    EngagementAnalysis,
)

logger = logging.getLogger(__name__)


class ViralPredictor:
    """Predicts viral score using trained ML models."""

    def __init__(self, model_loader: ModelLoader = None):
        self.model_loader = model_loader or get_model_loader()
        self.feature_mapping = self._build_feature_mapping()

    def _build_feature_mapping(self) -> Dict[str, str]:
        """Map analysis features to ML model feature names."""
        # This mapping should match the feature names used during training
        return {
            # Visual features
            'scene_changes': 'scene_changes',
            'movement_score': 'movement_score',
            'visual_rhythm_score': 'visual_rhythm_score',
            'image_quality_score': 'image_quality_score',
            'composition_score': 'composition_score',
            'person_detected': 'person_detected',
            'text_overlay_detected': 'text_overlay_detected',
            'first_seconds_changes': 'first_seconds_changes',
            'brightness_variation': 'brightness_variation',
            
            # Audio features
            'has_voice': 'has_voice',
            'has_music': 'has_music',
            'silence_ratio': 'silence_ratio',
            'volume_changes': 'volume_changes',
            'rhythm_score': 'rhythm_score',
            'audio_quality_score': 'audio_quality_score',
            'sync_score': 'sync_score',
            'tempo': 'tempo',
            
            # Hook features
            'hook_strength': 'hook_strength',
            'first_frame_impact': 'first_frame_impact',
            'curiosity_score': 'curiosity_score',
            'surprise_score': 'surprise_score',
            'promise_score': 'promise_score',
            'delivers_on_promise': 'delivers_on_promise',
            'visual_hook_score': 'visual_hook_score',
            'audio_hook_score': 'audio_hook_score',
            
            # Retention features
            'intro_speed_score': 'intro_speed_score',
            'repetition_score': 'repetition_score',
            'rhythm_changes': 'rhythm_changes',
            'narrative_progression_score': 'narrative_progression_score',
            'anticipation_score': 'anticipation_score',
            'payoff_score': 'payoff_score',
            'dead_zones_count': 'dead_zones_count',
            
            # Engagement features
            'comment_potential': 'comment_potential',
            'share_potential': 'share_potential',
            'save_potential': 'save_potential',
            'reaction_potential': 'reaction_potential',
            'debate_potential': 'debate_potential',
            'identification_potential': 'identification_potential',
            'explicit_cta': 'explicit_cta',
            
            # Composite scores
            'overall_score': 'overall_score',
            'hook_score': 'hook_score',
            'retention_score': 'retention_score',
            'narrative_score': 'narrative_score',
            'clarity_score': 'clarity_score',
            'originality_score': 'originality_score',
            'emotional_score': 'emotional_score',
            'shareability_score': 'shareability_score',
            'audience_fit_score': 'audience_fit_score',
            
            # Metadata
            'duration': 'duration',
            'creator_followers': 'creator_followers',
        }

    def extract_ml_features(self, analysis: AnalysisResult) -> Dict[str, float]:
        """Extract ML model features from analysis result."""
        features = {}

        # Visual features
        vis = analysis.visual_analysis
        features['scene_changes'] = float(vis.scene_changes)
        features['movement_score'] = vis.movement_score
        features['visual_rhythm_score'] = vis.visual_rhythm_score
        features['image_quality_score'] = vis.image_quality_score
        features['composition_score'] = vis.composition_score
        features['person_detected'] = float(vis.person_detected)
        features['text_overlay_detected'] = float(vis.text_overlay_detected)
        features['first_seconds_changes'] = float(vis.first_seconds_changes)
        features['brightness_variation'] = vis.brightness_variation

        # Audio features
        aud = analysis.audio_analysis
        features['has_voice'] = float(aud.has_voice)
        features['has_music'] = float(aud.has_music)
        features['silence_ratio'] = aud.silence_ratio
        features['volume_changes'] = float(aud.volume_changes)
        features['rhythm_score'] = aud.rhythm_score
        features['audio_quality_score'] = aud.audio_quality_score
        features['sync_score'] = aud.sync_score
        features['tempo'] = aud.tempo or 0.0

        # Hook features
        hook = analysis.hook_analysis
        features['hook_strength'] = hook.hook_strength
        features['first_frame_impact'] = hook.first_frame_impact
        features['curiosity_score'] = hook.curiosity_score
        features['surprise_score'] = hook.surprise_score
        features['promise_score'] = hook.promise_score
        features['delivers_on_promise'] = float(hook.delivers_on_promise)
        features['visual_hook_score'] = hook.visual_hook_score
        features['audio_hook_score'] = hook.audio_hook_score

        # Retention features
        ret = analysis.retention_analysis
        features['intro_speed_score'] = ret.intro_speed_score
        features['repetition_score'] = ret.repetition_score
        features['rhythm_changes'] = float(ret.rhythm_changes)
        features['narrative_progression_score'] = ret.narrative_progression_score
        features['anticipation_score'] = ret.anticipation_score
        features['payoff_score'] = ret.payoff_score
        features['dead_zones_count'] = float(len(ret.dead_zones))

        # Engagement features
        eng = analysis.engagement_analysis
        features['comment_potential'] = eng.comment_potential
        features['share_potential'] = eng.share_potential
        features['save_potential'] = eng.save_potential
        features['reaction_potential'] = eng.reaction_potential
        features['debate_potential'] = eng.debate_potential
        features['identification_potential'] = eng.identification_potential
        features['explicit_cta'] = float(eng.explicit_cta)

        # Composite scores
        features['overall_score'] = analysis.overall_score
        features['hook_score'] = analysis.hook_score
        features['retention_score'] = analysis.retention_score
        features['narrative_score'] = analysis.narrative_score
        features['clarity_score'] = analysis.clarity_score
        features['originality_score'] = analysis.originality_score
        features['emotional_score'] = analysis.emotional_score
        features['shareability_score'] = analysis.shareability_score
        features['audience_fit_score'] = analysis.audience_fit_score

        return features

    def predict_viral_score(
        self, 
        analysis: AnalysisResult, 
        model_name: str = None
    ) -> Optional[float]:
        """Predict viral score using ML model."""
        features = self.extract_ml_features(analysis)
        return self.model_loader.predict_viral_score(features, model_name)

    def predict_with_confidence(
        self, 
        analysis: AnalysisResult,
        model_name: str = None
    ) -> Dict[str, Any]:
        """Predict viral score with confidence interval."""
        features = self.extract_ml_features(analysis)
        loader = self.model_loader
        
        if model_name is None:
            model_name = loader.get_best_model('mae')
            if model_name is None and loader.list_models():
                model_name = loader.list_models()[0]
        
        if model_name is None:
            return {
                'score': None,
                'confidence': 0,
                'model_used': None,
                'error': 'No models available'
            }

        # Get predictions from multiple models if available
        models = loader.list_models()
        predictions = []
        
        for m in models:
            pred = loader.predict(m, features)
            if pred is not None:
                predictions.append(pred)
        
        if not predictions:
            return {
                'score': None,
                'confidence': 0,
                'model_used': None,
                'error': 'All models failed'
            }

        # Ensemble prediction (median for robustness)
        ensemble_score = np.median(predictions)
        
        # Confidence based on prediction agreement
        if len(predictions) > 1:
            std = np.std(predictions)
            # Lower std = higher confidence
            confidence = max(0, min(100, 100 - std * 2))
        else:
            confidence = 70  # Single model default confidence

        return {
            'score': float(ensemble_score),
            'confidence': float(confidence),
            'model_used': model_name,
            'individual_predictions': {m: loader.predict(m, features) for m in models},
            'ensemble_method': 'median',
        }


def create_viral_predictor(model_dir: str = "./models") -> ViralPredictor:
    """Factory function to create viral predictor."""
    loader = get_model_loader(model_dir)
    return ViralPredictor(loader)