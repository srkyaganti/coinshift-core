FROM node:16-alpine

RUN mkdir -p /usr/src/app

WORKDIR /usr/src/app

copy . .

RUN yarn install --prod

EXPOSE 3000

CMD ["yarn", "start"]