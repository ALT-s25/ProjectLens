FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit && mkdir data && chown node:node data
COPY analyze.js connect.js server.js realworld.zip ./
COPY public ./public
USER node
ENV LENS_CONTAINER=1
CMD ["npm","start"]
