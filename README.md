# PULSO — Viral Lab

> **Análisis y predicción de viralidad de vídeos cortos para TikTok, Instagram Reels y YouTube Shorts**

PULSO es una plataforma completa que ayuda a creadores a entender el potencial viral de sus vídeos antes de publicarlos, proporcionando análisis detallados, puntuaciones explicables y recomendaciones accionables basadas en patrones de contenido de alto rendimiento.

## 🎯 Características Principales

### Análisis Multidimensional
- **Gancho inicial (0-3s)**: Curiosidad, sorpresa, promesa, pregunta, conflicto, impacto visual
- **Retención**: Velocidad de intro, zonas muertas, repetición, progresión narrativa, payoff
- **Interacción**: Comentarios, compartidos, guardados, reacciones, debate, identificación
- **Técnico**: Calidad visual, audio, sincronización, ritmo

### Puntuación Inteligente (0-100)
- Ponderada: Gancho 25%, Retención 25%, Narrativa 10%, Claridad 10%, Originalidad 10%, Emoción 10%, Compartibilidad 10%
- Ajuste por tamaño de cuenta (creadores pequeños tienen bonus de viralidad relativa)
- Categorías: Bajo (0-39), Moderado (40-59), Interesante (60-74), Alto (75-89), Excepcional (90-100)

### Recomendaciones Accionables
Cada análisis genera 5-8 recomendaciones específicas con:
- Problema detectado
- Por qué perjudica la viralidad
- Solución concreta
- Ejemplo de mejora
- Impacto estimado y prioridad

### Patrones de Alto Rendimiento
Comparación automática con patrones encontrados en vídeos virales reales:
- Gancho potente + Retención sólida
- Alta compartibilidad
- Contenido guardable (educativo)
- Narrativa tipo historia

## 🏗️ Arquitectura

```
pulso-viral-lab/
├── backend/                 # FastAPI + Python
│   ├── app/
│   │   ├── api/v1/         # REST endpoints
│   │   ├── core/           # Config, security
│   │   ├── db/             # SQLAlchemy + PostgreSQL
│   │   ├── models/         # SQLAlchemy models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── services/       # Business logic
│   │   │   ├── video_processor.py  # OpenCV, ffmpeg, Whisper
│   │   │   ├── analyzer.py         # Rule-based scoring
│   │   │   ├── storage.py          # File handling
│   │   │   └── auth.py             # JWT + sessions
│   │   └── ml/             # ML integration
│   │       ├── model_loader.py     # Load trained models
│   │       └── predictor.py        # Feature extraction + prediction
│   ├── tests/              # Pytest suite
│   └── Dockerfile
├── frontend/               # React + TypeScript + Tailwind
│   ├── src/
│   │   ├── components/     # UI components
│   │   │   ├── ui/         # Button, Card, Input, Badge
│   │   │   ├── video/      # VideoUpload (iOS Safari compatible), VideoPlayer
│   │   │   ├── analysis/   # ScoreCircle, RecommendationCard, Hook/Retention/Engagement analysis
│   │   │   └── layout/     # Header, Sidebar, etc.
│   │   ├── pages/          # Dashboard, AnalysisResult, History, Compare, Settings, Login/Register
│   │   ├── hooks/          # Custom React hooks (useAuth, useVideoUpload, useAnalysis, etc.)
│   │   ├── stores/         # Zustand state management
│   │   ├── services/       # API client (axios)
│   │   ├── types/          # TypeScript types
│   │   └── utils/          # Helpers
│   └── Dockerfile
├── ml/                     # Machine Learning Pipeline
│   ├── pipeline/
│   │   └── data_loader.py  # Dataset loading, feature extraction, labeling
│   ├── training/
│   │   └── train_model.py  # LightGBM, CatBoost, XGBoost, RF, Ridge training
│   ├── evaluation/
│   │   └── evaluate.py     # Comprehensive evaluation + visualizations
│   └── scripts/
│       ├── download_data.py
│       ├── train.py
│       └── evaluate.py
├── docker/
│   └── docker-compose.yml  # Full stack: PostgreSQL, Redis, Backend, Celery, Frontend
└── README.md
```

## 🚀 Inicio Rápido

### Prerrequisitos
- Docker & Docker Compose
- Node.js 18+ (para desarrollo frontend)
- Python 3.11+ (para desarrollo backend/ML)
- Cuenta NVIDIA para Nemotron 3 Ultra (opcional)

### Con Docker (Recomendado)

```bash
# Clonar y configurar
git clone <repo>
cd pulso-viral-lab

# Configurar variables de entorno
cp backend/.env.example backend/.env
# Editar backend/.env con tus claves

# Levantar todo el stack
cd docker
docker-compose up -d

# Ver logs
docker-compose logs -f backend
```

Esto levanta:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379
- **Flower (Celery monitoring)**: http://localhost:5555

### Desarrollo Local

#### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Editar .env
uvicorn app.main:app --reload --port 8000
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
# http://localhost:5173
```

#### ML Pipeline
```bash
cd ml
pip install -r ../backend/requirements.txt

# 1. Descargar y preprocesar datos (ver licencias!)
python scripts/download_data.py --dataset tiktok_209k --data-dir ./data

# 2. Entrenar modelos
python scripts/train.py --dataset tiktok_209k --data-dir ./data --output-dir ./models

# 3. Evaluar mejor modelo
python scripts/evaluate.py --model ./models/lgb_regression_viral_score.txt --metadata ./models/lgb_regression_viral_score_metadata.json --test-data ./data/processed/tiktok_209k/test.parquet
```

## 📊 Pipeline de ML

### Datasets Soportados
| Dataset | Licencia | Uso Comercial | Tamaño | Videos | Creadores |
|---------|----------|---------------|--------|--------|-----------|
| TikTok 209K | CC BY-NC 4.0 | ❌ Solo investigación | ~50GB | 209K | 1,872 |
| TikTok 50K | MIT | ✅ Sí | ~500GB | 50K | N/A (sin followers) |
| YouTube Shorts | Custom | ❌ Solo investigación | ~100GB | 100K | 5,000 |

> **⚠️ IMPORTANTE**: Verifica siempre las licencias actuales antes de usar cualquier dataset. Los datasets CC BY-NC 4.0 **no pueden usarse comercialmente** sin autorización.

### Features Extraídas
1. **Engagement**: views, likes, comments, shares, rates
2. **Creador-relativo**: views/follower, engagement/follower, percentil dentro del creador, rank
3. **Temporal**: hora, día semana, mes, fin de semana
4. **Video**: duración, bucket de duración
4. **Ratios**: comment/like, share/like, comment vs like rate

### Labels Generados
- `relative_performance`: views per follower (continua)
- `creator_percentile`: percentil dentro del creador (continua)
- `median_deviation_log`: desviación log vs mediana creador (continua)
- `is_top_10pct_creator`: top 10% dentro del creador (binaria)
- `is_viral_absolute`: top 1% absoluto (binaria)
- `is_high_relative`: top 20% views/follower (binaria)
- `performance_tier`: 5 categorías (categórica)
- `viral_score`: 0-100 compuesto (continua)

### Modelos Entrenados
- **LightGBM** (regression + classification)
- **CatBoost** (regression)
- **XGBoost** (regression)
- **Random Forest** (regression)
- **Ridge Regression** (baseline)

### Evaluación
- Métricas: MAE, RMSE, R², Spearman, AUC-ROC
- Calibración por deciles
- Desempeño por buckets de followers
- Desempeño por tier de performance
- Análisis de residuos
- Feature importance por categoría

## 🎨 Diseño UX/UI

### Paleta de Colores (Tema Oscuro)
- **Fondo**: `#0a0f1a` (negro azulado)
- **Tarjetas**: `#1a2234`
- **Bordes**: `#2d3a50` / `#3d4a60`
- **Acento Lima**: `#a3e635` (primario, éxito)
- **Acento Violeta**: `#a855f7` (secundario, premium)
- **Texto**: `#f8fafc` / `#cbd5e1` / `#64748b`

### Componentes Clave
- **VideoUpload**: Compatible con iOS Safari (input nativo, requestAnimationFrame)
- **ScoreCircle**: Círculos de puntuación animados con gradientes
- **RecommendationCard**: Tarjetas con prioridad, impacto, ejemplo
- **AnalysisSection**: Acordeones colapsibles para cada dimensión

### Responsive
- Mobile-first
- Breakpoints: 640px, 768px, 1024px, 1280px
- Touch-friendly (min 44px targets)

## 🔒 Seguridad

- Validación de archivos (tipo, tamaño, magic bytes)
- JWT + HttpOnly cookies para auth
- Rate limiting en endpoints de upload
- Sanitización de nombres de archivo
- Eliminación automática de archivos temporales
- CORS configurado
- Headers de seguridad (CSP, HSTS, etc.)

## 🧪 Testing

```bash
# Backend
cd backend
pytest tests/ -v --cov=app

# Frontend
cd frontend
npm run test

# E2E (requiere servicios corriendo)
cd docker
docker-compose -f docker-compose.yml -f docker-compose.test.yml up --abort-on-container-exit
```

## 📦 Despliegue Producción

### Variables de Entorno Críticas
```env
SECRET_KEY=generate-with-openssl-rand-base64-32
DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/pulso
REDIS_URL=redis://host:6379/0
NVIDIA_API_KEY=your-nvidia-key
ENVIRONMENT=production
DEBUG=false
CORS_ORIGINS=https://tudominio.com
```

### Docker Swarm / Kubernetes
```bash
# Build images
docker-compose -f docker-compose.yml -f docker-compose.prod.yml build

# Deploy
docker stack deploy -c docker-compose.prod.yml pulso
```

## 📈 Roadmap

- [ ] Integración real con Nemotron 3 Ultra para análisis semántico avanzado
- [ ] Modelo multimodal (visual + audio + texto) con PyTorch
- [ ] Pipeline de re-entrenamiento automático con feedback de usuarios
- [ ] API pública para desarrolladores
- [ ] App móvil nativa (React Native)
- [ ] Integración directa con TikTok/Instagram/YouTube APIs
- [ ] A/B testing framework para recomendaciones
- [ ] Exportación a PDF/Notion de reportes

## 🤝 Contribuir

1. Fork el repo
2. Crea branch: `git checkout -b feature/nueva-funcionalidad`
3. Commit: `git commit -am 'Add nueva funcionalidad'`
4. Push: `git push origin feature/nueva-funcionalidad`
5. Pull Request

## 📄 Licencia

MIT License - Ver `LICENSE` para detalles.

## 🙏 Agradecimientos

- NVIDIA por Nemotron 3 Ultra
- OpenCV, FFmpeg, Whisper, LightGBM, CatBoost, XGBoost communities
- Creación de datasets de acceso abierto (respetando licencias)

---

**PULSO — Viral Lab** | Hecho con ❤️ para creadores que quieren crecer inteligentemente