FROM node:17-alpine

RUN mkdir -p /usr/src/app

WORKDIR /usr/src/app

COPY . .

RUN yarn install --prod

EXPOSE 3000

CMD ["yarn", "start"]