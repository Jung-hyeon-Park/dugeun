FROM node:24-alpine
WORKDIR /app

ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

EXPOSE 3000
# 운영 배포 시: RUN npm run build 후 CMD ["npm", "run", "start"]
CMD ["npm", "run", "dev"]
