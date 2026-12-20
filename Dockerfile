FROM node:22-slim

WORKDIR /app

# Install ffmpeg for AI Video Studio & KPI renders on Cloud 24/7
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=4000
ENV OFFICE_3D_PORT=3001
ENV OFFICE_3D_ORIGIN=http://127.0.0.1:3001

EXPOSE 4000

CMD ["node", "server/start-prod.mjs"]
