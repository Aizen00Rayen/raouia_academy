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
RUN rm /etc/nginx/conf.d/default.conf && mkdir -p /etc/nginx/snippets \
    # Volume mount points owned by uid 1000 = the backend's `app` user: when Docker
    # initialises an empty shared volume from this image, it must stay writable
    # for the backend (collectstatic, uploads). nginx only reads them.
    && mkdir -p /usr/share/nginx/html/static /usr/share/nginx/html/media \
    && chown 1000:1000 /usr/share/nginx/html/static /usr/share/nginx/html/media
# Rendered to conf.d/default.conf at start; only NGINX_* variables are substituted.
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    NGINX_ENVSUBST_FILTER=^NGINX_
COPY nginx/security-headers.conf nginx/proxy-backend.conf /etc/nginx/snippets/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/index.html || exit 1

CMD ["nginx", "-g", "daemon off;"]
