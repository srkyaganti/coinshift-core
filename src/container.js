const awilix = require('awilix');
const { scopePerRequest } = require('awilix-express');
const server = require('./interfaces/http/server');
const routes = require('./interfaces/http/router');
const logger = require('./infra/logger');
const config = require('../config');
const databaseHooksConfig = require('./infra/database/hooksConfig');
const modelLoader = require('./infra/database/modelLoader');
const sequelize = require('./infra/database/sequelize');
const ioredis = require('./infra/database/ioredis');
const app = require('./app');
const fs = require('./interfaces/utils/fs');
const CustomError = require('./infra/error');
const cache = require('./infra/cache');
const constants = require('./constants');
const abis = require('../resources/abis');
const gnosisAssets = require('./modules/blockchain/services/evm/gnosis/assets');
const notificationMsgFactory = require('./modules/postcardProxy/builder/notificationMsgFactory');
const transactionNotificationBuilder = require('./modules/postcardProxy/builder/transactionNotificationBuilder');
const postcardClient = require('./modules/postcardProxy/client/postcardClient');
const postcardInAppSQSClient = require('./modules/postcardProxy/client/postcardInAppSQSClient');

const errorHandlerMiddleware = require('./interfaces/http/middlewares/errorHandler');
const authenticateMiddleware = require('./interfaces/http/middlewares/authenticateMiddleware');
const clientMiddleware = require('./interfaces/http/middlewares/clientMiddleware');
const individualUserAuthMiddleware = require('./interfaces/http/middlewares/individualUserAuthMiddleware');
const routeContextMiddleware = require('./interfaces/http/middlewares/routeContextMiddleware');
const userContextMiddleware = require('./interfaces/http/middlewares/userContextMiddleware');
const responseHandlerMiddleware = require('./interfaces/http/middlewares/responseHandlerMiddleware');
const authorizationMiddleware = require('./interfaces/http/middlewares/authorizationMiddleware');
const adminMiddleware = require('./interfaces/http/middlewares/adminMiddleware');
const validationMiddleware = require('./interfaces/http/middlewares/validationMiddleware');
const logResponseHandlerMiddleware = require('./interfaces/http/middlewares/logResponseHandlerMiddleware');

const databaseHooksRegistryService = require('./infra/database/hooksRegistry');

const response = require('./infra/support/response');
const bigNumber = require('./infra/support/bigNumber');
const utils = require('./infra/support/utils');
const httpClient = require('./infra/httpClient');
const graphqlClient = require('./infra/graphqlClient');
const cls = require('./infra/cls');
const awsService = require('./infra/aws');
const lock = require('./infra/lock');
const customHook = require('./infra/hook/customHook');
const jwt = require('./infra/jwt');
const web3 = require('./infra/web3');
const transactionDecorator = require('./infra/transaction');
const date = require('./infra/support/date');
const web3Listener = require('./infra/listener/web3');

const { createContainer, asValue, asFunction, Lifetime } = awilix;

const container = createContainer();

// SYSTEM
container.register({
  app: asFunction(app).singleton(),
  server: asFunction(server).singleton(),
  router: asFunction(routes).singleton(),
  logger: asFunction(logger).singleton(),
  sequelize: asFunction(sequelize)
    .singleton()
    .disposer((conn) => conn.close()),
  fs: asFunction(fs).singleton(),
  ioredis: asFunction(ioredis)
    .singleton()
    .disposer((conn) => conn.close()),
  config: asValue(config),
  cache: asFunction(cache)
    .singleton()
    .disposer((client) => client.quit()),
  databaseHooksConfig: asFunction(databaseHooksConfig),
  modelLoader: asFunction(modelLoader),
  constants: asValue(constants),
  abis: asValue(abis),
  gnosisAssets: asValue(gnosisAssets),
  lock: asFunction(lock).singleton(),
  container: asValue(container),
});

// middlewares
container.register({
  containerMiddleware: asValue(scopePerRequest(container)),
  authenticateMiddleware: asFunction(authenticateMiddleware).singleton(),
  clientMiddleware: asFunction(clientMiddleware).singleton(),
  individualUserAuthMiddleware: asFunction(individualUserAuthMiddleware).singleton(),
  errorHandlerMiddleware: asFunction(errorHandlerMiddleware).singleton(),
  routeContextMiddleware: asFunction(routeContextMiddleware).singleton(),
  userContextMiddleware: asFunction(userContextMiddleware).singleton(),
  authorizationMiddleware: asFunction(authorizationMiddleware).singleton(),
  adminMiddleware: asFunction(adminMiddleware).singleton(),
  responseHandlerMiddleware: asFunction(responseHandlerMiddleware).singleton(),
  validationMiddleware: asFunction(validationMiddleware).singleton(),
  logResponseHandlerMiddleware: asFunction(logResponseHandlerMiddleware).singleton(),
});

// INFRA
container.register({
  response: asFunction(response).singleton(),
  CustomError: asFunction(CustomError).singleton(),
  transactionDecorator: asFunction(transactionDecorator).singleton(),
  jwt: asFunction(jwt).singleton(),
  utils: asFunction(utils).singleton(),
  web3: asFunction(web3).singleton(),
  awsService: asFunction(awsService).singleton(),
  customHook: asFunction(customHook).singleton(),
  httpClient: asFunction(httpClient).singleton(),
  graphqlClient: asFunction(graphqlClient).singleton(),
  bigNumber: asFunction(bigNumber).singleton(),
  cls: asFunction(cls).singleton(),
  date: asFunction(date).singleton(),
  web3Listener: asFunction(web3Listener).singleton(),
  databaseHooksRegistryService: asFunction(databaseHooksRegistryService).singleton(),
});

// postcard-proxy
container.register({
  notificationMsgFactory: asFunction(notificationMsgFactory).singleton(),
  transactionNotificationBuilder: asFunction(transactionNotificationBuilder).singleton(),
  postcardClient: asFunction(postcardClient).singleton(),
  postcardInAppSQSClient: asFunction(postcardInAppSQSClient).singleton(),
});

// EVENT CHANNEL INFRA
container.loadModules(['infra/eventChannel/*.js'], {
  resolverOptions: {
    register: asFunction,
    lifetime: Lifetime.SINGLETON,
  },
  cwd: __dirname,
});

// SERVICES
container.loadModules(['modules/**/services/*.js'], {
  resolverOptions: {
    register: asFunction,
    lifetime: Lifetime.SINGLETON,
  },
  cwd: __dirname,
});

// Should be deprecated later
container.loadModules(['modules/**/services/**/**/*.js'], {
  resolverOptions: {
    register: asFunction,
    lifetime: Lifetime.SINGLETON,
  },
  cwd: __dirname,
});

// Should be deprecated later
container.loadModules(['modules/**/services/**/*.js'], {
  resolverOptions: {
    register: asFunction,
    lifetime: Lifetime.SINGLETON,
  },
  cwd: __dirname,
});

// FACADES
container.loadModules(['modules/**/facades/**/*.js'], {
  resolverOptions: {
    register: asFunction,
    lifetime: Lifetime.SINGLETON,
  },
  cwd: __dirname,
});

// REPOSITORIES
container.loadModules(['modules/**/repositories/*.js'], {
  resolverOptions: {
    register: asFunction,
    lifetime: Lifetime.SINGLETON,
  },
  cwd: __dirname,
});

module.exports = container;
