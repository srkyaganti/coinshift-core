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
  const {
    transactionService,
    transactionHashService,
    logger,
    transactionProposalService,
    transactionExportService,
    streamPayoutService,
    erc20TransactionService,
  } = container.cradle;

  router.get('/export/filter', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { query, user } = req;

      const result = await transactionExportService.getTransactionsReportFilter(query, user);

      res.status(200).json(Success({ result }));
    } catch (e) {
      next(e);
    }
  });

  router.get('/export', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const result = await transactionService.getTransactionsReport(req.query, req.user);
      res.attachment('coinshift-transactions-report.csv').send(result);
    } catch (e) {
      next(e);
    }
  });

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

  router.post('/safe', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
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
      await transactionHashService.captureTransactionAccountAddressAndInviteUsers({ data: { ...body, walletAddress, organisationId, userId } });
      res.status(Status.CREATED).json(Success('Transaction Action captured successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.post('/decode', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`decode transaction data`);
      const result = await transactionService.decodeTransactionData({ ...body, organisationId });
      res.status(Status.CREATED).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/cashflow', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { accounts, startDate, endDate },
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      logger.info(`get cashflow details`);
      console.log({ accountParams: accounts });
      const result = await erc20TransactionService.getAllTransactionsByOrganisationIdAndAccounts(organisationId, accounts);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/test', async (req, res, next) => {
    try {
      const {
        query: { accounts, startDate, endDate },
      } = req;
      logger.info(`get cashflow details`);
      console.log({ accountParams: accounts });
      const result = await erc20TransactionService.getAllTransactionsByOrganisationIdAndAccounts('452cf04c-d169-4e91-9068-5f87f1da6815', accounts);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.get('/abi', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        body,
        user: {
          organisation: { id: organisationId },
        },
        query,
      } = req;
      logger.info(`decode transaction data`);
      const result = await transactionService.getContractABI({ query, organisationId });
      res.status(Status.OK).json(Success(result));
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

  router.patch('/:transactionId/tags', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
        body,
        user: loggedInUser,
      } = req;
      logger.info(`Update transaction tags`);
      await transactionService.updateTransactionTags({ transactionId, body, loggedInUser });
      res.status(Status.CREATED).json(Success('Transaction updated successfully'));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:transactionId/notes', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        params: { transactionId },
        body,
        user: loggedInUser,
      } = req;
      logger.info(`Update transaction notes`);
      await transactionService.updateTransactionNotes({ transactionId, body, loggedInUser });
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
