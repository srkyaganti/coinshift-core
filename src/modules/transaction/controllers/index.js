const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    authenticateMiddleware,
    userContextMiddleware,
  } = container.cradle;
  const { transactionsService, logger } = container.cradle;

  // TODO: implement methods below
  // create transaction
  // execute transaction
  // get transactions
  // get transaction
  // delete transaction

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      transactionsService.prototype;
      logger.info(`Initiate transaction`);
      // const result = await transactionsService.createTransaction({ user: req.user, body: req.body });
      res.status(Status.OK).json(Success('Initiate transaction'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
