# готовий образ juice shop + наші виправлені файли
FROM node:24 AS build
WORKDIR /src
COPY server.ts .
COPY lib/insecurity.ts lib/
COPY routes/login.ts routes/basket.ts routes/changePassword.ts routes/
RUN npx -y esbuild@0.25.0 server.ts lib/*.ts routes/*.ts --format=cjs --platform=node --outbase=. --outdir=build

FROM bkimminich/juice-shop:v20.5.0
COPY --from=build /src/build /juice-shop/build
