FROM nginx:stable-alpine

COPY docs/ /usr/share/nginx/html/
COPY docs/dora-dashboard.html /usr/share/nginx/html/index.html
COPY scripts/feature-flags-entrypoint.sh /docker-entrypoint.d/40-feature-flags.sh
RUN chmod +x /docker-entrypoint.d/40-feature-flags.sh

EXPOSE 80
