.PHONY: help dev build test clean docker-up docker-down docker-logs backend-dev frontend-dev ml-train ml-evaluate

# Default target
help:
	@echo "PULSO — Viral Lab Development Commands"
	@echo ""
	@echo "Development:"
	@echo "  make dev           - Start full stack with Docker Compose"
	@echo "  make backend-dev   - Start backend only (local)"
	@echo "  make frontend-dev  - Start frontend only (local)"
	@echo ""
	@echo "Docker:"
	@echo "  make docker-up     - Start all services"
	@echo "  make docker-down   - Stop all services"
	@echo "  make docker-logs   - View logs"
	@echo "  make docker-build  - Build all images"
	@echo ""
	@echo "Testing:"
	@echo "  make test          - Run all tests"
	@echo "  make test-backend  - Run backend tests"
	@echo "  make test-frontend - Run frontend tests"
	@echo ""
	@echo "ML Pipeline:"
	@echo "  make ml-download   - Download dataset (specify DATASET=name)"
	@echo "  make ml-train      - Train models (specify DATASET=name)"
	@echo "  make ml-evaluate   - Evaluate best model"
	@echo ""
	@echo "Maintenance:"
	@echo "  make clean         - Clean build artifacts"
	@echo "  make lint          - Lint code"

# Development
dev: docker-up

backend-dev:
	cd backend && source venv/bin/activate && uvicorn app.main:app --reload --port 8000

frontend-dev:
	cd frontend && npm run dev

# Docker
docker-up:
	cd docker && docker-compose up -d

docker-down:
	cd docker && docker-compose down

docker-logs:
	cd docker && docker-compose logs -f

docker-build:
	cd docker && docker-compose build

# Testing
test: test-backend test-frontend

test-backend:
	cd backend && source venv/bin/activate && pytest tests/ -v

test-frontend:
	cd frontend && npm run test

# ML Pipeline
ml-download:
	@if [ -z "$(DATASET)" ]; then echo "Usage: make ml-download DATASET=tiktok_209k"; exit 1; fi
	cd ml && python scripts/download_data.py --dataset $(DATASET) --data-dir ../data

ml-train:
	@if [ -z "$(DATASET)" ]; then echo "Usage: make ml-train DATASET=tiktok_209k"; exit 1; fi
	cd ml && python scripts/train.py --dataset $(DATASET) --data-dir ../data --output-dir ../models

ml-evaluate:
	@if [ -z "$(MODEL)" ]; then echo "Usage: make ml-evaluate MODEL=path/to/model.txt"; exit 1; fi
	cd ml && python scripts/evaluate.py --model $(MODEL) --metadata $(MODEL:.txt=_metadata.json) --test-data ../data/processed/$(DATASET)/test.parquet

# Maintenance
clean:
	rm -rf backend/venv backend/__pycache__ backend/.pytest_cache
	rm -rf frontend/node_modules frontend/dist frontend/.vite
	rm -rf ml/data ml/models ml/evaluation_results
	cd docker && docker-compose down -v

lint:
	cd backend && source venv/bin/activate && ruff check app/
	cd frontend && npm run lint