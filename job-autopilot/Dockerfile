FROM mcr.microsoft.com/playwright:v1.64.0-noble
WORKDIR /app
COPY . .
RUN npm ci && npm run build
ENV HOST=0.0.0.0 BROWSER_CHANNEL=chromium
CMD ["npm", "start"]
