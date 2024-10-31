const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    userContextMiddleware,
    individualUserAuthMiddleware,
    authenticateMiddleware,
  } = container.cradle;
  const {
    userService,
    userVerificationService,
    userAccountOrganisationService,
    gnosisService,
    logger,
    gnosisApiService,
    userOrganisationService,
    adminMiddleware,
  } = container.cradle;

  router.post('/register', userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      const token = await userService.createUser(body);
      res.status(Status.CREATED).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.post('/login', userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`USER POST payload :: ${JSON.stringify(body)}`);
      const token = await userService.login(body);
      res.status(Status.CREATED).json(Success(token));
    } catch (e) {
      next(e);
    }
  });

  router.get('/generate/signin-key', userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { walletAddress },
      } = req;
      logger.info(`attempting signing for ${walletAddress}`);
      const payload = await userVerificationService.generateRandomStringForVerification(walletAddress);
      res.status(Status.OK).json(Success(payload));
    } catch (e) {
      next(e);
    }
  });

  router.get('/verify', userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { walletAddress },
      } = req;
      const bearerTokenHeader = req.headers.authorization;
      if (!bearerTokenHeader) {
        res.status(Status.OK).json(Success(false));
      }
      const result = await userService.verifyToken({ bearerTokenHeader, walletAddress });
      res.status(Status.OK).json(Success(result));
    } catch (error) {
      next(error);
    }
  });

  router.get('/safes', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          walletAddress,
          organisation: { id: organisationId },
        },
      } = req;
      const accountDetails = await userAccountOrganisationService.getSafeOwnersByWalletAddress(walletAddress, organisationId);
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/safes/balance', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        query: { accountAddress, networkIds },
        user: {
          organisation: { id: organisationId },
        },
      } = req;
      const accountDetails = await userAccountOrganisationService.getNetworkTokensForSafe({ organisationId, accountAddress, networkIds });
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/safes/addresses/validate', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { body } = req;
      const accountDetails = await gnosisService.validateSafeAddress(body);
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.get('/ens/address', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { query } = req;
      const accountDetails = await gnosisApiService.getAddressFromENS(query);
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/ens/bulk-resolver', async (req, res, next) => {
    try {
      const { body } = req;
      const result = await gnosisApiService.bulkGetAddressFromENS(body);
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  router.post('/user_organisation', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        body,
      } = req;
      const accountDetails = await userOrganisationService.createUserWithUserOrganisation({ ...body, organisationId });
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  // router.post('/admin/user_organisation', adminMiddleware, async (req, res, next) => {
  //   try {
  //     const accountDetails = await userOrganisationService.createUserWithUserOrganisation(req.body);
  //     res.status(Status.OK).json(Success(accountDetails));
  //   } catch (e) {
  //     next(e);
  //   }
  // });

  router.post('/safes/details', async (req, res, next) => {
    try {
      const {
        body: { requests },
      } = req;
      const accountDetails = await gnosisService.getSafeDetails(requests);
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/organisation/deactivate', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user: loggedInUser, body } = req;
      const accountDetails = await userOrganisationService.deactivateUserOrgMapping({ ...body, loggedInUser });
      res.status(Status.OK).json(Success(accountDetails));
    } catch (e) {
      next(e);
    }
  });

  router.put('/', individualUserAuthMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const { user: loggedInUser, body } = req;
      const updatedUser = await userService.updateUser(body, loggedInUser.id);
      const resBody = { name: updatedUser.name, email: updatedUser.email };
      res.status(Status.OK).json(Success(resBody));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
