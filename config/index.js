require('dotenv').config()

// eslint-disable-next-line import/first
const fs = require('fs')
const path = require('path')
const crons = require('./crons')

function loadDbConfig () {
  if (fs.existsSync(path.join(__dirname, './database.js'))) {
    return require('./database')[ENV]
  }
  throw new Error('Database configuration is required')
}

function loadAppConfig () {
  if (fs.existsSync(path.join(__dirname, `./environments/${ENV}.js`))) {
    return require(`./environments/${ENV}.js`)
  }
  throw new Error('App configuration is required')
}

function loadRedisConfig () {
  if (fs.existsSync(path.join(__dirname, `./redis.js`))) {
    return require(`./redis/.js`)[ENV]
  }
  throw new Error('App configuration is required')
}

const ENV = process.env.NODE_ENV || 'development'

const dbConfig = loadDbConfig()
const appConfig = loadAppConfig()
const redisConfig = loadRedisConfig()

const config = {
  dbConfig,
  env: ENV,
  redis: redisConfig,
  ...appConfig,
  crons
};

module.exports = config
