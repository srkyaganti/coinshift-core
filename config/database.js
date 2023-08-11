require('dotenv').config();

const common = {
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
    max: 5,
    min: 1,
    acquire: 1000000,
    idle: 10000,
  },
};

module.exports = {
  local: {
    ...common,
  },
  staging: {
    ...common,
  },
  test: {
    ...common,
  },
  production: {
    ...common,
    pool: {
      max: 10,
      min: 5,
      acquire: 30000,
      idle: 10000,
    },
  },
};
