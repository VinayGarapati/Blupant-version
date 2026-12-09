FROM node:22-alpine

WORKDIR /app

RUN addgroup -S blupant && adduser -S blupant -G blupant

COPY backend/package.json ./package.json
RUN node -e "const fs=require('fs'); const p=require('./package.json'); delete p.dependencies['blupant-monorepo']; fs.writeFileSync('package.json', JSON.stringify(p,null,2)+'\\n')" \
    && npm install --omit=dev

COPY backend/src ./src

RUN mkdir -p /app/uploads && chown -R blupant:blupant /app

USER blupant

ENV NODE_ENV=production
ENV BACKEND_PORT=5000

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:5000/ready >/dev/null 2>&1 || exit 1

CMD ["sh", "-c", "node src/seeds/seed.js && node src/server.js"]
