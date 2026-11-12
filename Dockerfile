FROM node:20-alpine

WORKDIR /app

# Copy dependency manifests
COPY package.json bun.lock* package-lock.json* ./

# Install dependencies (both prod and build tools)
RUN npm install --legacy-peer-deps && npm cache clean --force

# Copy application code
COPY . .

# Build production client bundle into dist/
RUN npm run build

# Create local data directory for mounting external local GeoJSON
RUN mkdir -p /app/data

# Pre-populate baseline datasets if available
RUN if [ -f /app/public/data/signals.geojson ]; then cp /app/public/data/signals.geojson /app/data/signals.geojson; fi
RUN if [ -f /app/public/data/watchlist.json ]; then cp /app/public/data/watchlist.json /app/data/watchlist.json; fi

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

# Container healthcheck against /api/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

# Start full-stack Express server with Vite static delivery & AI endpoints
CMD ["npm", "start"]
