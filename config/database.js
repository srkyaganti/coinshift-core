/* eslint-disable no-unused-expressions */
const dotenv = require('dotenv');

dotenv.config().parsed;

module.exports = {
  development: {
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    // host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    dialect: 'mysql',
    define: {
      freezeTableName: true,
      underscored: true,
    },
    logQueryParameters: true,
    benchmark: true,
    dialectOptions: {
      connectTimeout: 300000,
      // useUTC: true // -->Add this line. for reading from database
    },
    replication: {
      read: { host: process.env.READ_REPLICA_DATABASE_HOST },
      write: { host: process.env.DATABASE_HOST },
    },
    pool: {
      max: 40,
      min: 1,
      acquire: 1000000,
      idle: 10000,
    },
  },
  local: {
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    // host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    dialect: 'mysql',
    define: {
      freezeTableName: true,
      underscored: true,
    },
    logQueryParameters: true,
    benchmark: true,
    dialectOptions: {
      connectTimeout: 300000,
      // useUTC: true // -->Add this line. for reading from database
    },
    replication: {
      read: { host: process.env.READ_REPLICA_DATABASE_HOST },
      write: { host: process.env.DATABASE_HOST },
    },
    pool: {
      max: 40,
      min: 1,
      acquire: 1000000,
      idle: 10000,
    },
  },
  staging: {
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    benchmark: true,
    // host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    dialect: 'mysql',
    define: {
      freezeTableName: true,
      underscored: true,
    },
    dialectOptions: {
      connectTimeout: 300000,
      // useUTC: true // -->Add this line. for reading from database
    },
    logQueryParameters: true,
    replication: {
      read: { host: process.env.READ_REPLICA_DATABASE_HOST },
      write: { host: process.env.DATABASE_HOST },
    },
    pool: {
      max: 40,
      min: 1,
      acquire: 1000000,
      idle: 10000,
    },
  },
  test: {
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    // host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    dialect: 'mysql',
    benchmark: true,
    define: {
      freezeTableName: true,
      underscored: true,
    },
    logQueryParameters: true,
    dialectOptions: {
      // useUTC: true // -->Add this line. for reading from database
    },
    replication: {
      read: { host: process.env.READ_REPLICA_DATABASE_HOST },
      write: { host: process.env.DATABASE_HOST },
    },
    pool: {
      max: 30,
      min: 0,
      acquire: 1000000,
      idle: 10000,
    },
  },
  production: {
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    benchmark: true,
    // host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    dialect: 'mysql',
    define: {
      freezeTableName: true,
      underscored: true,
    },
    logQueryParameters: true,
    dialectOptions: {
      connectTimeout: 300000,
      // useUTC: true // -->Add this line. for reading from database
    },
    replication: {
      read: { host: process.env.READ_REPLICA_DATABASE_HOST },
      write: { host: process.env.DATABASE_HOST },
    },
    pool: {
      max: 20,
      min: 10,
      acquire: 10000,
      idle: 1000,
    },
  },
};
