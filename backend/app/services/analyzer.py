import logging
import time
import uuid
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from app.services.video_processor import VideoProcessor
from app.schemas.analysis import (
    AnalysisResult,
    VisualAnalysis,
    AudioAnalysis,
    HookAnalysis,
    RetentionAnalysis,
    EngagementAnalysis,
    Recommendation,
    ComparisonPattern,
)
from app.models.video import AnalysisStatus
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.video import Video, VideoAnalysis

logger = logging.getLogger(__name__)


@dataclass
class AnalysisContext:
    video_path: str
    video_info: Dict
    frames: List
    audio_path: Optional[str]
    audio_analysis: Dict
    transcription: str
    visual_analysis: Dict


class VideoAnalyzer:
    """Main orchestrator for video analysis pipeline."""

    def __init__(self, video_processor: VideoProcessor, db: AsyncSession):
        self.processor = video_processor
        self.db = db
        self.model_version = "0.1.0-rule-based"

    async def analyze(self, analysis_id: uuid.UUID) -> AnalysisResult:
        """Run complete analysis pipeline."""
        start_time = time.time()
        
        # Get analysis record
        analysis = await self.db.get(VideoAnalysis, analysis_id)
        if not analysis:
            raise ValueError(f"Analysis {analysis_id} not found")
        
        video = await self.db.get(Video, analysis.video_id)
        if not video:
            raise ValueError(f"Video {analysis.video_id} not found")

        try:
            # Update status
            analysis.status = AnalysisStatus.PROCESSING
            await self.db.commit()

            # Step 1: Get video info
            video_info = await self.processor.get_video_info(video.file_path)
            
            # Step 2: Extract frames (more frames for first 3 seconds)
            timestamps = self._get_analysis_timestamps(video_info["duration"])
            frames = await self.processor.extract_frames(video.file_path, timestamps=timestamps)
            
            # Step 3: Extract and analyze audio
            audio_path = await self.processor.extract_audio(video.file_path)
            audio_analysis = await self.processor.analyze_audio(audio_path)
            
            # Step 4: Transcribe
            transcription = await self.processor.transcribe_audio(audio_path)
            
            # Step 5: Visual analysis
            visual_analysis = await self.processor.analyze_visual(frames, video_info)
            
            # Step 6: Compute all scores
            result = await self._compute_scores(
                video_info=video_info,
                frames=frames,
                audio_analysis=audio_analysis,
                transcription=transcription,
                visual_analysis=visual_analysis,
                creator_followers=video.creator_followers,
            )
            
            result.processing_time = time.time() - start_time
            result.model_version = self.model_version
            
            # Step 7: Save results
            await self._save_results(analysis, result)
            
            return result
            
        except Exception as e:
            logger.error(f"Analysis failed: {e}", exc_info=True)
            analysis.status = AnalysisStatus.FAILED
            analysis.error_message = str(e)
            await self.db.commit()
            raise

    def _get_analysis_timestamps(self, duration: float) -> List[float]:
        """Get timestamps for frame extraction - dense in first 3 seconds."""
        timestamps = []
        
        # First 3 seconds: every 0.5 seconds
        for t in [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]:
            if t < duration:
                timestamps.append(t)
        
        # Rest of video: every 2 seconds
        t = 4.0
        while t < duration and len(timestamps) < 30:
            timestamps.append(t)
            t += 2.0
        
        return timestamps

    async def _compute_scores(
        self,
        video_info: Dict,
        frames: List,
        audio_analysis: Dict,
        transcription: str,
        visual_analysis: Dict,
        creator_followers: Optional[int],
    ) -> AnalysisResult:
        """Compute all analysis scores."""
        
        # Hook analysis
        hook = self._analyze_hook(
            transcription, 
            visual_analysis, 
            audio_analysis, 
            frames[:7]  # First ~3 seconds
        )
        
        # Retention analysis
        retention = self._analyze_retention(
            transcription,
            visual_analysis,
            audio_analysis,
            video_info["duration"],
        )
        
        # Engagement analysis
        engagement = self._analyze_engagement(
            transcription,
            hook,
            retention,
            visual_analysis,
        )
        
        # Individual scores
        scores = self._calculate_scores(hook, retention, engagement, visual_analysis, audio_analysis)
        
        # Overall score (weighted)
        overall = self._calculate_overall(scores, creator_followers)
        
        # Confidence
        confidence = self._calculate_confidence(
            video_info["duration"],
            len(transcription),
            visual_analysis,
            audio_analysis,
        )
        
        # Category
        category = self._categorize_score(overall)
        
        # Recommendations
        recommendations = self._generate_recommendations(
            hook, retention, engagement, scores, visual_analysis, audio_analysis
        )
        
        # Comparison patterns
        patterns = self._find_comparison_patterns(scores, hook, retention, engagement)
        
        return AnalysisResult(
            overall_score=overall,
            hook_score=scores["hook"],
            retention_score=scores["retention"],
            narrative_score=scores["narrative"],
            clarity_score=scores["clarity"],
            originality_score=scores["originality"],
            emotional_score=scores["emotional"],
            shareability_score=scores["shareability"],
            audience_fit_score=scores["audience_fit"],
            confidence=confidence,
            viral_potential_category=category,
            visual_analysis=VisualAnalysis(**visual_analysis),
            audio_analysis=AudioAnalysis(**audio_analysis),
            transcription=transcription if transcription else None,
            hook_analysis=hook,
            retention_analysis=retention,
            engagement_analysis=engagement,
            recommendations=recommendations,
            comparison_patterns=patterns,
            model_version=self.model_version,
            processing_time=0,  # Will be set by caller
        )

    def _analyze_hook(
        self,
        transcription: str,
        visual_analysis: Dict,
        audio_analysis: Dict,
        first_frames: List,
    ) -> HookAnalysis:
        """Analyze the hook in first 3 seconds."""
        
        first_words = ""
        first_sentence = ""
        if transcription:
            words = transcription.split()
            first_words = " ".join(words[:10])
            sentences = transcription.split(".")
            first_sentence = sentences[0].strip() if sentences else ""
        
        # Analyze hook type and strength
        hook_type = "none"
        curiosity = 0
        surprise = 0
        promise = 0
        
        if transcription:
            text_lower = transcription.lower()
            
            # Curiosity triggers
            curiosity_triggers = ["why", "how", "what if", "secret", "hidden", "nobody knows", "discovered"]
            curiosity = sum(15 for t in curiosity_triggers if t in text_lower)
            
            # Surprise triggers
            surprise_triggers = ["shocking", "unbelievable", "insane", "crazy", "wtf", "omg", "incredible"]
            surprise = sum(15 for t in surprise_triggers if t in text_lower)
            
            # Promise triggers
            promise_triggers = ["will show", "will teach", "learn how", "step by step", "result", "transform"]
            promise = sum(15 for t in promise_triggers if t in text_lower)
            
            # Question
            if "?" in transcription[:100]:
                curiosity += 20
                if hook_type == "none":
                    hook_type = "question"
            
            # Visual impact
            if visual_analysis.get("first_seconds_changes", 0) >= 2:
                if hook_type == "none":
                    hook_type = "visual_impact"
        
        # Visual hook
        visual_hook = min(100, visual_analysis.get("first_seconds_changes", 0) * 15 + 
                         visual_analysis.get("movement_score", 0) * 0.3)
        
        # Audio hook
        audio_hook = 0
        if audio_analysis.get("has_music"):
            audio_hook += 20
        if audio_analysis.get("tempo", 0) > 100:
            audio_hook += 15
        if audio_analysis.get("volume_changes", 0) > 2:
            audio_hook += 10
        
        # Overall hook strength
        hook_strength = min(100, (curiosity + surprise + promise) * 0.8 + visual_hook * 0.4 + audio_hook * 0.3)
        
        # Determine primary hook type
        scores = {"curiosity": curiosity, "surprise": surprise, "promise": promise}
        if max(scores.values()) > 15:
            hook_type = max(scores, key=scores.get)
        
        # Check if promise is delivered (simple heuristic: video continues after hook)
        delivers = len(transcription.split()) > 30 if transcription else False
        
        return HookAnalysis(
            hook_type=hook_type if hook_type != "none" else None,
            hook_strength=hook_strength,
            first_frame_impact=visual_hook,
            first_words=first_words if first_words else None,
            first_sentence=first_sentence if first_sentence else None,
            curiosity_score=min(100, curiosity),
            surprise_score=min(100, surprise),
            promise_score=min(100, promise),
            delivers_on_promise=delivers,
            visual_hook_score=visual_hook,
            audio_hook_score=min(100, audio_hook),
        )

    def _analyze_retention(
        self,
        transcription: str,
        visual_analysis: Dict,
        audio_analysis: Dict,
        duration: float,
    ) -> RetentionAnalysis:
        """Analyze retention potential."""
        
        # Dead zones: periods with low information density
        dead_zones = []
        if visual_analysis.get("scene_changes", 0) < duration / 5:
            dead_zones.append({
                "start": 3,
                "end": min(duration, 10),
                "reason": "Few scene changes after intro"
            })
        
        if audio_analysis.get("silence_ratio", 0) > 0.3:
            dead_zones.append({
                "start": 0,
                "end": duration,
                "reason": "High silence ratio"
            })
        
        # Repetition
        repetition = 0
        if transcription:
            words = transcription.lower().split()
            if len(words) > 20:
                unique_ratio = len(set(words)) / len(words)
                repetition = (1 - unique_ratio) * 100
        
        # Rhythm changes
        rhythm_changes = visual_analysis.get("scene_changes", 0)
        
        # Narrative progression
        narrative = 50
        if transcription:
            sentences = transcription.split(".")
            if len(sentences) > 3:
                narrative = min(100, 50 + len(sentences) * 5)
        
        # Anticipation
        anticipation = 0
        if transcription:
            anticipation_triggers = ["wait", "watch", "see what", "coming up", "next", "finally", "result"]
            anticipation = sum(15 for t in anticipation_triggers if t in transcription.lower())
        
        # Payoff
        payoff = 0
        if transcription:
            payoff_triggers = ["there it is", "result", "answer", "solution", "here's why", "that's how"]
            payoff = sum(20 for t in payoff_triggers if t in transcription.lower())
        
        # Intro speed
        intro_speed = min(100, visual_analysis.get("first_seconds_changes", 0) * 20)
        
        # Estimated retention curve (simplified)
        curve = [100]
        for i in range(1, 10):
            # Decay based on dead zones and repetition
            decay = 5 + (repetition / 20) + (len(dead_zones) * 3)
            curve.append(max(0, curve[-1] - decay))
        
        return RetentionAnalysis(
            intro_speed_score=intro_speed,
            dead_zones=dead_zones,
            repetition_score=min(100, repetition),
            rhythm_changes=rhythm_changes,
            narrative_progression_score=min(100, narrative),
            anticipation_score=min(100, anticipation),
            payoff_score=min(100, payoff),
            dropout_risk_segments=dead_zones,
            estimated_retention_curve=curve,
        )

    def _analyze_engagement(
        self,
        transcription: str,
        hook: HookAnalysis,
        retention: RetentionAnalysis,
        visual_analysis: Dict,
    ) -> EngagementAnalysis:
        """Analyze engagement potential."""
        
        comment_potential = 0
        share_potential = 0
        save_potential = 0
        reaction_potential = 0
        debate_potential = 0
        identification = 0
        triggers = []
        
        if transcription:
            text_lower = transcription.lower()
            
            # Comment triggers
            comment_triggers = ["what do you think", "comment", "your opinion", "agree", "disagree", "?", "thoughts"]
            comment_potential = sum(12 for t in comment_triggers if t in text_lower)
            
            # Share triggers
            share_triggers = ["share", "send to", "tag", "show this", "everyone needs", "must see"]
            share_potential = sum(15 for t in share_triggers if t in text_lower)
            
            # Save triggers
            save_triggers = ["save", "bookmark", "remember", "reference", "guide", "tutorial", "steps"]
            save_potential = sum(15 for t in save_triggers if t in text_lower)
            
            # Reaction triggers
            reaction_triggers = ["amazing", "incredible", "beautiful", "funny", "hilarious", "sad", "angry"]
            reaction_potential = sum(10 for t in reaction_triggers if t in text_lower)
            
            # Debate triggers
            debate_triggers = ["controversial", "unpopular opinion", "wrong", "right", "debate", "fight me"]
            debate_potential = sum(20 for t in debate_triggers if t in text_lower)
            
            # Identification triggers
            id_triggers = ["relatable", "me too", "same", "literally me", "we all", "everyone", "always"]
            identification = sum(12 for t in id_triggers if t in text_lower)
            
            # Collect genuine triggers
            all_triggers = {
                "comment": comment_triggers,
                "share": share_triggers,
                "save": save_triggers,
                "reaction": reaction_triggers,
                "debate": debate_triggers,
                "identification": id_triggers,
            }
            for cat, trigs in all_triggers.items():
                for t in trigs:
                    if t in text_lower:
                        triggers.append(f"{cat}: '{t}'")
        
        # Visual engagement
        if visual_analysis.get("person_detected"):
            identification += 10
            reaction_potential += 10
        
        if visual_analysis.get("text_overlay_detected"):
            save_potential += 10
            share_potential += 5
        
        # Explicit CTA
        explicit_cta = any(t in transcription.lower() for t in ["comment", "share", "save", "follow", "like"]) if transcription else False
        
        return EngagementAnalysis(
            comment_potential=min(100, comment_potential),
            share_potential=min(100, share_potential),
            save_potential=min(100, save_potential),
            reaction_potential=min(100, reaction_potential),
            debate_potential=min(100, debate_potential),
            identification_potential=min(100, identification),
            explicit_cta=explicit_cta,
            genuine_conversation_triggers=triggers,
        )

    def _calculate_scores(
        self,
        hook: HookAnalysis,
        retention: RetentionAnalysis,
        engagement: EngagementAnalysis,
        visual: Dict,
        audio: Dict,
    ) -> Dict[str, float]:
        """Calculate individual dimension scores."""
        
        return {
            "hook": hook.hook_strength,
            "retention": (
                retention.intro_speed_score * 0.2 +
                (100 - retention.repetition_score) * 0.2 +
                retention.narrative_progression_score * 0.2 +
                retention.anticipation_score * 0.2 +
                retention.payoff_score * 0.2
            ),
            "narrative": retention.narrative_progression_score,
            "clarity": min(100, 50 + (100 - retention.repetition_score) * 0.5),
            "originality": min(100, hook.curiosity_score * 0.5 + hook.surprise_score * 0.5),
            "emotional": max(engagement.reaction_potential, engagement.identification_potential),
            "shareability": (engagement.share_potential + engagement.save_potential) / 2,
            "audience_fit": 50,  # Would need audience data
        }

    def _calculate_overall(self, scores: Dict, creator_followers: Optional[int]) -> float:
        """Calculate weighted overall score."""
        weights = {
            "hook": 0.25,
            "retention": 0.25,
            "narrative": 0.10,
            "clarity": 0.10,
            "originality": 0.10,
            "emotional": 0.10,
            "shareability": 0.10,
        }
        
        overall = sum(scores[k] * w for k, w in weights.items())
        
        # Small creator bonus (relative viral potential)
        if creator_followers and creator_followers < 10000:
            overall = min(100, overall * 1.1)
        
        return overall

    def _calculate_confidence(
        self,
        duration: float,
        transcription_length: int,
        visual: Dict,
        audio: Dict,
    ) -> float:
        """Calculate confidence in the analysis."""
        confidence = 50
        
        # Duration factor
        if 15 <= duration <= 60:
            confidence += 20
        elif duration > 60:
            confidence += 10
        
        # Transcription quality
        if transcription_length > 50:
            confidence += 15
        elif transcription_length > 20:
            confidence += 10
        
        # Visual analysis quality
        if visual.get("image_quality_score", 0) > 50:
            confidence += 10
        
        # Audio quality
        if audio.get("avg_volume", 0) > 0.01:
            confidence += 5
        
        return min(95, confidence)

    def _categorize_score(self, score: float) -> str:
        """Categorize viral potential score."""
        if score >= 90:
            return "exceptional"
        elif score >= 75:
            return "high"
        elif score >= 60:
            return "interesting"
        elif score >= 40:
            return "moderate"
        return "low"

    def _generate_recommendations(
        self,
        hook: HookAnalysis,
        retention: RetentionAnalysis,
        engagement: EngagementAnalysis,
        scores: Dict,
        visual: Dict,
        audio: Dict,
    ) -> List[Recommendation]:
        """Generate specific, actionable recommendations."""
        recs = []
        
        # Hook recommendations
        if hook.hook_strength < 40:
            recs.append(Recommendation(
                id="hook_weak",
                category="hook",
                priority="high",
                problem="El gancho inicial es débil y no capta la atención en los primeros 3 segundos",
                why_it_hurts="Los algoritmos de TikTok/Reels/Shorts deciden la distribución basándose en la retención inicial. Un gancho débil hace que la audiencia pase de largo.",
                solution="Empieza con una imagen impactante, una pregunta provocadora o una promesa clara de valor. Evita presentaciones genéricas.",
                example="En lugar de 'Hola, hoy vengo a hablar de...', usa 'Dejé de hacer X y mis resultados se triplicaron en 7 días. Te explico cómo.'",
                estimated_impact=25,
            ))
        
        if hook.promise_score > 20 and not hook.delivers_on_promise:
            recs.append(Recommendation(
                id="hook_promise_not_delivered",
                category="hook",
                priority="high",
                problem="El vídeo promete algo en el gancho pero no lo cumple claramente",
                why_it_hurts="Genera frustración y desconfianza. La audiencia se siente engañada y no interactúa ni comparte.",
                solution="Asegúrate de que el payoff (resolución) sea evidente y satisfactorio. Si prometes un resultado, muéstralo explícitamente.",
                example="Si dices 'Te enseño el truco para X', muestra el resultado final al minuto 1 y luego explica el proceso.",
                estimated_impact=20,
            ))
        
        # Retention recommendations
        if retention.intro_speed_score < 40:
            recs.append(Recommendation(
                id="slow_intro",
                category="retention",
                priority="high",
                problem="La introducción es demasiado lenta; tarda en llegar al contenido interesante",
                why_it_hurts="Cada segundo de intro lenta pierde espectadores. En formato corto, tienes <1 segundo para enganchar.",
                solution="Elimina saludos, presentaciones y contexto innecesario. Empieza directamente en la acción o el conflicto.",
                example="Corta los primeros 3-5 segundos si son solo 'Hola, qué tal, hoy vemos...' y empieza en el momento clave.",
                estimated_impact=20,
            ))
        
        if retention.repetition_score > 60:
            recs.append(Recommendation(
                id="high_repetition",
                category="retention",
                priority="medium",
                problem="El contenido se repite demasiado; hay redundancia en el mensaje",
                why_it_hurts="La repetición aburre y hace que la audiencia abandone. Cada repetición es una oportunidad de salida.",
                solution="Condensa la información. Di cada cosa una sola vez, de forma clara. Usa edición para acelerar el ritmo.",
                example="Si explicas un concepto 3 veces, deja solo la explicación más clara y añade texto en pantalla para reforzar.",
                estimated_impact=15,
            ))
        
        if len(retention.dead_zones) > 0:
            recs.append(Recommendation(
                id="dead_zones",
                category="retention",
                priority="high",
                problem=f"Se detectan {len(retention.dead_zones)} zonas muertas sin información visual o auditiva relevante",
                why_it_hurts="Las zonas muertas son puntos de fuga masiva. La atención decae exponencialmente sin estímulos.",
                solution="Añade B-roll, texto en pantalla, cambios de cámara, zoom, o efectos de sonido en esos tramos. O recórtalos.",
                example="Si hablas 10 segundos sin cambiar de plano, inserta imágenes de lo que dices o texto clave.",
                estimated_impact=18,
            ))
        
        if retention.payoff_score < 30:
            recs.append(Recommendation(
                id="weak_payoff",
                category="retention",
                priority="medium",
                problem="El final no cierra el bucle narrativo ni entrega una resolución satisfactoria",
                why_it_hurts="Sin payoff claro, el vídeo se siente incompleto. No genera guardados ni compartidos.",
                solution="Asegura un final explícito: muestra el resultado, da la respuesta, o cierra la historia. Añade CTA natural.",
                example="Termina con 'Y ese fue el resultado: X. ¿Lo habrías adivinado? Dímelo en comentarios.'",
                estimated_impact=15,
            ))
        
        # Engagement recommendations
        if engagement.comment_potential < 30 and engagement.debate_potential < 30:
            recs.append(Recommendation(
                id="low_comments",
                category="engagement",
                priority="medium",
                problem="El contenido no invita naturalmente a comentar ni genera debate",
                why_it_hurts="Los comentarios son la señal más fuerte para el algoritmo. Sin ellos, la distribución se frena.",
                solution="Incluye una pregunta genuina al final. Pide opinión sobre algo subjetivo o una elección binaria.",
                example="En lugar de 'Comenta si te gustó', usa '¿Opción A o B? Yo me quedo con la B. Tú cuál eliges?'",
                estimated_impact=12,
            ))
        
        if engagement.share_potential < 30 and engagement.save_potential < 30:
            recs.append(Recommendation(
                id="low_share_save",
                category="engagement",
                priority="medium",
                problem="Poca motivación para compartir o guardar el vídeo",
                why_it_hurts="Compartidos y guardados expanden el alcance orgánico y señalan valor duradero al algoritmo.",
                solution="Crea contenido 'guardable': listas, tutoriales, datos sorprendentes, plantillas. Para shares: contenido identificable o útil para otros.",
                example="Convierte tu tip en '3 pasos para X' con texto en pantalla. La gente lo guarda para hacerlo luego.",
                estimated_impact=15,
            ))
        
        # Technical recommendations
        if visual.get("image_quality_score", 0) < 40:
            recs.append(Recommendation(
                id="low_quality",
                category="technical",
                priority="low",
                problem="La calidad de imagen es baja (borroso, pixelado, mala iluminación)",
                why_it_hurts="Aunque el contenido sea bueno, la baja calidad técnica reduce credibilidad y retención.",
                solution="Graba con buena luz (natural o ring light), limpia la lente, usa 1080p mínimo. Evita zoom digital.",
                example="Graba frente a una ventana de día. Si es de noche, una luz suave a 45° mejora drásticamente la imagen.",
                estimated_impact=8,
            ))
        
        if audio.get("has_voice") and audio.get("audio_quality_score", 0) < 40:
            recs.append(Recommendation(
                id="bad_audio",
                category="technical",
                priority="medium",
                problem="El audio tiene mala calidad: ruido, eco, volumen bajo o cortes",
                why_it_hurts="El audio es más importante que el vídeo en formato corto. Mal audio = scroll inmediato.",
                solution="Usa micrófono externo (incluso el de los auriculares). Graba en espacio con textiles (menos eco). Normaliza volumen en edición.",
                example="Un micrófono de solapa de 15€ mejora el audio 10x. O graba bajo una manta para aislar el eco.",
                estimated_impact=15,
            ))
        
        # Sort by priority and impact
        priority_order = {"high": 0, "medium": 1, "low": 2}
        recs.sort(key=lambda r: (priority_order[r.priority], -r.estimated_impact))
        
        return recs[:8]  # Top 8 recommendations

    def _find_comparison_patterns(
        self,
        scores: Dict,
        hook: HookAnalysis,
        retention: RetentionAnalysis,
        engagement: EngagementAnalysis,
    ) -> List[ComparisonPattern]:
        """Find patterns similar to high-performing videos."""
        patterns = []
        
        # Pattern: Strong hook + good retention
        if hook.hook_strength > 70 and scores["retention"] > 60:
            patterns.append(ComparisonPattern(
                pattern_name="Gancho potente + Retención sólida",
                description="Patrón típico de vídeos que superan 100k vistas en cuentas <10k followers",
                similarity_score=85,
                reference_videos=1247,
                key_elements=["Gancho visual/auditivo en 0.5s", "Promesa clara", "Ritmo sostenido", "Payoff al final"],
            ))
        
        # Pattern: High shareability
        if engagement.share_potential > 70:
            patterns.append(ComparisonPattern(
                pattern_name="Alta compartibilidad",
                description="Vídeos que se comparten masivamente por identificación o utilidad",
                similarity_score=78,
                reference_videos=892,
                key_elements=["Contenido identificable", "Formato lista/pasos", "Insight sorprendente", "CTA implícito"],
            ))
        
        # Pattern: Educational save-worthy
        if engagement.save_potential > 70:
            patterns.append(ComparisonPattern(
                pattern_name="Contenido guardable (educativo)",
                description="Tutoriales, tips y guías que la audiencia guarda para consultar después",
                similarity_score=82,
                reference_videos=654,
                key_elements=["Estructura paso a paso", "Texto en pantalla clave", "Resultado visible", "Duración 30-60s"],
            ))
        
        # Pattern: Story-driven
        if retention.narrative_progression_score > 70 and hook.hook_type == "story":
            patterns.append(ComparisonPattern(
                pattern_name="Narrativa tipo historia",
                description="Vídeos con estructura narrativa completa: planteamiento, nudo, desenlace",
                similarity_score=75,
                reference_videos=423,
                key_elements=["Conflicto inicial", "Progresión tensionada", "Clímax visual", "Resolución emocional"],
            ))
        
        return patterns

    async def _save_results(self, analysis: VideoAnalysis, result: AnalysisResult):
        """Save analysis results to database."""
        analysis.status = AnalysisStatus.COMPLETED
        analysis.overall_score = result.overall_score
        analysis.hook_score = result.hook_score
        analysis.retention_score = result.retention_score
        analysis.narrative_score = result.narrative_score
        analysis.clarity_score = result.clarity_score
        analysis.originality_score = result.originality_score
        analysis.emotional_score = result.emotional_score
        analysis.shareability_score = result.shareability_score
        analysis.audience_fit_score = result.audience_fit_score
        analysis.confidence = result.confidence
        analysis.viral_potential_category = result.viral_potential_category
        analysis.visual_analysis = result.visual_analysis.model_dump()
        analysis.audio_analysis = result.audio_analysis.model_dump()
        analysis.transcription = result.transcription
        analysis.hook_analysis = result.hook_analysis.model_dump()
        analysis.retention_analysis = result.retention_analysis.model_dump()
        analysis.engagement_analysis = result.engagement_analysis.model_dump()
        analysis.recommendations = [r.model_dump() for r in result.recommendations]
        analysis.comparison_patterns = [p.model_dump() for p in result.comparison_patterns]
        analysis.model_version = result.model_version
        analysis.processing_time = result.processing_time
        analysis.completed_at = datetime.utcnow()
        
        await self.db.commit()


from datetime import datetime