# Stage 1: Build the React + Vite frontend
FROM node:22-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_API_URL=""
RUN npm run build

# Stage 2: FastAPI backend serving API + built SPA
FROM python:3.13-slim
WORKDIR /app/backend

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

ENV SERVE_FRONTEND=true
ENV FRONTEND_DIST_DIR=/app/frontend/dist
EXPOSE 8000

CMD ["sh", "-c", "python -m app.bootstrap_db && alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
