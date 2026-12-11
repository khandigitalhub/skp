# SKP — Shahin Khan Platform
# Native module (better-sqlite3) is compiled in a build stage on Alpine and the
# runtime image only carries the finished node_modules, so no compilers ship.
FROM node:24-alpine AS build
RUN apk upgrade --no-cache && apk add --no-cache python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .

FROM node:24-alpine
RUN echo "os-refresh 2026-12-11" && apk upgrade --no-cache && apk add --no-cache libstdc++
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    DATA_DIR=/app/data \
    UPLOAD_DIR=/app/uploads
COPY --from=build /app /app
RUN mkdir -p /app/data /app/uploads && chown -R node:node /app/data /app/uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]
