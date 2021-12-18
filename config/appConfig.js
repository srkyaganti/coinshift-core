const { DEVELOPMENT } = require("../src/constants/environments");

module.exports = {
  [DEVELOPMENT]: {
    port: process.env.NODE_PORT,
    logging: {
      maxsize: 100 * 1024,
      maxFiles: 2,
      colorize: false,
    },
  },
};
