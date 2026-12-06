FROM nginx:stable-alpine

COPY docs/ /usr/share/nginx/html/
COPY docs/dora-dashboard.html /usr/share/nginx/html/index.html

EXPOSE 80
