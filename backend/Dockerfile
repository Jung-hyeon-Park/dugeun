FROM node:24-alpine
WORKDIR /app

# prisma schema engine(migrate) 실행에 필요
RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# prisma.config.ts 가 DATABASE_URL 을 요구하므로 빌드 시엔 더미 값 사용
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate \
 && npm run build

EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start"]
