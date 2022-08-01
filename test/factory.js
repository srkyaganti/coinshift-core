const { resolve } = require('src/container');

const { sequelize } = resolve('sequelize');
const redis = resolve('cache');
const utils = resolve('utils');
const web3 = resolve('web3');
const config = resolve('config');
const response = resolve('response');
const ioredis = resolve('ioredis');
const dynamo = resolve('dynamo');
const models = (name) => resolve('sequelize')[name];
const services = (name) => resolve(name);
const repositories = (name) => resolve(name);
const infra = (name) => resolve(name);
const constants = resolve('constants');
const logger = resolve('logger');
const gnosisAssets = resolve('gnosisAssets');
const abis = resolve('abis');

module.exports = {
  sequelize,
  models,
  services,
  infra,
  constants,
  redis,
  logger,
  repositories,
  utils,
  response,
  web3,
  config,
  gnosisAssets,
  ioredis,
  dynamo,
  abis,
};
