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
  const { transactionService, transactionHashService, logger } = container.cradle;

  // TODO: implement methods below
  // create transaction
  // execute transaction
  // get transactions
  // get transaction
  // delete transaction

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user, body } = req;
      logger.info(`Initiate transaction`);
      await transactionService.createTransaction({ user, body });
      res.status(Status.CREATED).json(Success('Transaction initiated'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/:transactionId/user/actions', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
        body,
        user: loggedInUser,
      } = req;
      logger.info(`Capture User actions`);
      await transactionService.captureUserAction({ transactionId, body, loggedInUser });
      res.status(Status.CREATED).json(Success('Action captured successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/hash', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Capture Transaction Hash`);
      await transactionHashService.captureTransactionAction({ data: body });
      res.status(Status.CREATED).json(Success('Transaction Action captured successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:transactionId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
        user,
      } = req;
      logger.info(`Get transaction details`);
      const {
        transactionInfo: { id: createdTransactionId },
        signingData,
      } = await transactionService.getTransactionDetails({ transactionId, user });
      res.status(Status.OK).json(Success({ transactionId: createdTransactionId, signingData }));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:transactionId/executable', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
      } = req;
      logger.info(`Check if transaction is executable or not`);
      const transactionInfo = await transactionService.isTransactionExecutable({ transactionId });
      res.status(Status.OK).json(Success(transactionInfo));
    } catch (e) {
      next(e);
    }
  });

  router.get('/accounts/:accountId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { accountId },
      } = req;
      logger.info(`Get transaction details`);
      const transactionInfo = await transactionService.getTransactions({ accountId });
      res.status(Status.OK).json(Success(transactionInfo));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
