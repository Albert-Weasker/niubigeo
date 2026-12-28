# Stage 1: build pure static SPA assets
FROM node:22-alpine AS builder
WORKDIR /build

COPY package.json package-lock.json tsconfig.json tsconfig.node.json vite.config.ts ./
RUN npm ci --ignore-scripts

COPY src/sdk ./src/sdk
COPY src/web ./src/web
RUN npm run build:web

# Stage 2: minimal static Nginx container (no Node runtime, no backend, no database)
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /build/dist/web /usr/share/nginx/html
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
