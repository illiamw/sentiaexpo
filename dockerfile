FROM node:22-alpine AS builder

WORKDIR /app

# Dependências necessárias para compilar módulos nativos
RUN apk add --no-cache \
    python3 \
    make \
    g++

COPY package*.json ./

RUN npm ci

COPY . .

RUN npx expo export --platform web


# =========================
# Stage 2 - Nginx
# =========================
FROM nginx:alpine

RUN rm -rf /usr/share/nginx/html/*

COPY nginx.conf /etc/nginx/conf.d/default.conf

# Aplicação Expo Web
COPY --from=builder /app/dist /usr/share/nginx/html

# Política de privacidade
COPY assets/content/politica-privacidade-datapulse.pdf \
     /usr/share/nginx/html/privacy.pdf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]