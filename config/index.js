/* eslint-disable */
const fs = require('fs');
const path = require('path');

const ENV = process.env.NODE_ENV || 'development';

function checkUndefined(message, envs) {
  if (ENV === 'development' || ENV === 'staging' || ENV === 'test') {
    return;
  }
  for (const [key, value] of Object.entries(envs)) {
    if (key === 'port') {
      continue;
    }
    if (value === undefined) {
      console.log(`${message}. Please define ${key}`);
      process.exit();
    } else if (typeof value === 'object') {
      checkUndefined(message, value);
    }
  }
}

function loadDbConfig() {
  if (fs.existsSync(path.join(__dirname, './database.js'))) {
    const envs = require('./database')[ENV];
    checkUndefined('Database configuration is required', envs);
    return envs;
  }
  throw new Error('Database configuration is required');
}

function loadAppConfig() {
  if (fs.existsSync(path.join(__dirname, `./environments/${ENV}.js`))) {
    const envs = require(`./environments/${ENV}.js`);
    checkUndefined('App configuration is required', envs);
    return envs;
  }
  throw new Error('App configuration is required');
}

function loadRedisConfig() {
  if (fs.existsSync(path.join(__dirname, `./redis.js`))) {
    const envs = require(`./redis.js`)[ENV];
    checkUndefined('Redis configuration is required', envs);
    return envs;
  }
  throw new Error('Redis configuration is required');
}

const dbConfig = loadDbConfig();
const appConfig = loadAppConfig();
const redisConfig = loadRedisConfig();

console.log('INFURA_API_KEY :: ', process.env.INFURA_API_KEY);

const config = {
  dbConfig,
  env: ENV,
  redis: redisConfig,
  ...appConfig,
};

module.exports = config;
