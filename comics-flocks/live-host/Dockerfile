FROM node:22-alpine

RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    xvfb

ENV NODE_ENV=production \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium-browser \
    PORT=8080 \
    HOST=0.0.0.0 \
    LIVE_HOST_HEADLESS=1

WORKDIR /app
RUN npm init -y >/dev/null && npm install --omit=dev playwright-core@1.52.0 && npm cache clean --force
COPY . .

EXPOSE 8080
CMD ["node", "server.mjs"]
