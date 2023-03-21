FROM node:17-alpine

RUN mkdir -p /usr/src/app

WORKDIR /usr/src/app

COPY package.json ./
COPY yarn.lock ./

RUN yarn install --prod RUN --frozen-lockfile

COPY . .

EXPOSE 3000

CMD ["yarn", "start"]