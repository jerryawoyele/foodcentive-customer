FROM node:24-bookworm-slim
WORKDIR /app
COPY server.cjs ./
RUN mkdir /data && chown node:node /data
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4173 DB_PATH=/data/restaurants.sqlite
EXPOSE 4173
VOLUME ["/data"]
CMD ["node","server.cjs"]
