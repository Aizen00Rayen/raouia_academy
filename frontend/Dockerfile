# Stage 1: Build the React application
FROM node:22-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
# Reproducible install from the lockfile; no install scripts from dependencies.
RUN npm ci --no-audit --no-fund --ignore-scripts

ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
ARG VITE_META_PIXEL_ID
ENV VITE_META_PIXEL_ID=${VITE_META_PIXEL_ID}

COPY . .
RUN npm run build

# Stage 2: Serve the application with Nginx
FROM nginx:1.27-alpine

# Copy the build output to replace the default nginx contents.
COPY --from=build /app/dist /usr/share/nginx/html

# Site config + shared security/proxy snippets
RUN rm /etc/nginx/conf.d/default.conf && mkdir -p /etc/nginx/snippets
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf nginx/proxy-backend.conf /etc/nginx/snippets/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/index.html || exit 1

CMD ["nginx", "-g", "daemon off;"]
