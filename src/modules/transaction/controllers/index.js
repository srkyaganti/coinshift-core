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
  const { transactionService, transactionHashService, logger, transactionProposalService, streamPayoutService } = container.cradle;

  // TODO: implement methods below
  // create transaction
  // execute transaction
  // get transactions
  // get transaction
  // delete transaction

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user, body } = req;
      const { feMetaData } = body;
      delete body.feMetaData;
      logger.info(`Initiate transaction`);
      const { transactionId } = await transactionService.createTransaction({ user, body, feMetaData });
      res.status(Status.CREATED).json(Success(transactionId));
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
      const {
        body,
        user: {
          id: userId,
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Capture Transaction Hash`);
      await transactionHashService.captureTransactionAccountAddress({ data: { ...body, walletAddress, organisationId, userId } });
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
      const { transactionInfo, signingData } = await transactionService.getTransactionDetails({ transactionId, user });
      res.status(Status.OK).json(Success({ transactionInfo, signingData }));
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

  router.put('/:transactionId', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
        body,
        user: loggedInUser,
      } = req;
      logger.info(`Update transaction`);
      await transactionService.updateTransaction({ transactionId, body, loggedInUser });
      res.status(Status.CREATED).json(Success('Transaction updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/:transactionId/proposal/confirmation', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
        body,
        user: loggedInUser,
      } = req;
      logger.info(`Confirm  propsal`);
      const result = await transactionProposalService.createProposalUserAction({ transactionId, body, loggedInUser });
      res.status(Status.CREATED).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.post('/validate/stream', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Validate  stream`);
      const result = await streamPayoutService.validateStream({ ...body, organisationId });
      res.status(Status.CREATED).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.post('/validate/streams', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`Validate streams`);
      const result = await streamPayoutService.checkStreamExistence({ ...body, organisationId });
      res.status(Status.CREATED).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
