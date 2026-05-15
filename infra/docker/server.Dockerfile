FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/client/package.json apps/client/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/server/package.json apps/server/package.json
COPY packages/rules-engine/package.json packages/rules-engine/package.json
RUN npm install --workspaces --include-workspace-root
COPY packages/rules-engine packages/rules-engine
COPY apps/server apps/server
WORKDIR /app/apps/server
EXPOSE 3000
CMD ["npm", "run", "start"]
