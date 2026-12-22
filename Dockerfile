FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.cjs identity.cjs admin.cjs database.cjs migrate.cjs schema.sql ./
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4173
EXPOSE 4173
CMD ["sh","-c","node migrate.cjs && node server.cjs"]
