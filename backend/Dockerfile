FROM node:22-alpine
WORKDIR /app

RUN addgroup -S blupant && adduser -S blupant -G blupant

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
RUN mkdir -p /app/uploads && chown -R blupant:blupant /app

USER blupant
EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:5000/ready >/dev/null 2>&1 || exit 1

CMD ["sh", "-c", "node src/seeds/seed.js && node src/server.js"]

