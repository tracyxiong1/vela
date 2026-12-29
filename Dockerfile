FROM node:22-bookworm-slim AS ui
WORKDIR /src/web
COPY web/package*.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM python:3.11-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VELA_DATA=/data
WORKDIR /app
COPY requirements*.txt ./
ARG WITH_MODEL=1
RUN if [ "$WITH_MODEL" = "1" ]; then pip install --no-cache-dir -r requirements-model.txt; \
    else pip install --no-cache-dir -r requirements.txt; fi \
    && useradd -m -u 10001 vela && install -d -o vela -g vela -m 700 /data
COPY vela/ ./vela/
COPY --from=ui /src/web/dist ./web/dist/
USER vela
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "vela.app:app", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers"]
