require('dotenv').config()

// eslint-disable-next-line import/first
const fs = require('fs')
const path = require('path')

function loadDbConfig () {
  if (fs.existsSync(path.join(__dirname, './database.js'))) {
    return require('./database')[ENV]
  }

  throw new Error('Database configuration is required')
}

const ENV = process.env.NODE_ENV || 'development'

const dbConfig = loadDbConfig()
const appConfig = require('./appConfig')[ENV]
const config = Object.assign({
  dbConfig,
  env: ENV
}, appConfig)

module.exports = config
