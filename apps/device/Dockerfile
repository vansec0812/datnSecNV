FROM node:24-bookworm
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev
COPY *.mjs ./
RUN mkdir /data && chown node:node /data
USER node
CMD ["node","index.mjs"]
