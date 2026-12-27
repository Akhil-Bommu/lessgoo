# Stage 1: build the React app
FROM node:22-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Django serves the API and the built app
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend backend
COPY --from=web /app/dist dist
WORKDIR /app/backend
RUN DATABASE_URL=postgres://x:x@localhost/x SECRET_KEY=build python manage.py collectstatic --no-input
CMD ["sh", "start.sh"]
