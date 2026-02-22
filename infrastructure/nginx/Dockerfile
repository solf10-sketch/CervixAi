FROM nginx:alpine

# Generate a self-signed TLS certificate for development.
# For production: mount a real certificate from Let's Encrypt or your CA.
RUN apk add --no-cache openssl && \
    mkdir -p /etc/nginx/certs && \
    openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
      -keyout /etc/nginx/certs/server.key \
      -out  /etc/nginx/certs/server.crt \
      -subj "/C=BR/ST=SP/L=SaoPaulo/O=CervixAI/CN=cervixai.local" \
      2>/dev/null

COPY nginx.conf /etc/nginx/nginx.conf
