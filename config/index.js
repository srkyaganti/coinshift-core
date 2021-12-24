require('dotenv').config();

// eslint-disable-next-line import/first
const fs = require('fs');
const path = require('path');
const crons = require('./crons');

function checkUndefined(message, envs) {
  if (ENV === 'development' || ENV === 'test') {
    return true;
  }
  for (const [key, value] of Object.entries(envs)) {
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
    let envs = require('./database')[ENV];
    checkUndefined('Database configuration is required', envs);
    return envs;
  }
  throw new Error('Database configuration is required');
}

function loadAppConfig() {
  if (fs.existsSync(path.join(__dirname, `./environments/${ENV}.js`))) {
    let envs = require(`./environments/${ENV}.js`);
    checkUndefined('App configuration is required', envs);
    return envs;
  }
  throw new Error('App configuration is required');
}

function loadRedisConfig() {
  if (fs.existsSync(path.join(__dirname, `./redis.js`))) {
    let envs = require(`./redis.js`)[ENV];
    checkUndefined('Redis configuration is required', envs);
    return envs;
  }
  throw new Error('Redis configuration is required');
}

const ENV = process.env.NODE_ENV || 'development';

const dbConfig = loadDbConfig();
const appConfig = loadAppConfig();
const redisConfig = loadRedisConfig();

const config = {
  dbConfig,
  env: ENV,
  redis: redisConfig,
  ...appConfig,
  crons,
};

module.exports = config;
