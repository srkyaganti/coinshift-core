const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
  } = container.cradle;
  const { logger } = container.cradle;

  return router;
};
