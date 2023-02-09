FROM node:18-bullseye-slim AS build

WORKDIR /usr/src/app

COPY package.json ./
COPY yarn.lock ./

RUN yarn install --prod

COPY . /usr/src/app


FROM gcr.io/distroless/nodejs:18

COPY --from=build /usr/src/app /usr/src/app

WORKDIR /usr/src/app

EXPOSE 3000

CMD ["start.js"]