FROM node:22-alpine AS build
WORKDIR /app
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
COPY package.json package-lock.json* ./
COPY apps/client/package.json apps/client/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/server/package.json apps/server/package.json
COPY packages/rules-engine/package.json packages/rules-engine/package.json
RUN npm install --workspaces --include-workspace-root
COPY apps/admin apps/admin
RUN npm run build -w apps/admin

FROM nginx:1.27-alpine
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html/admin
COPY infra/nginx/client.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
