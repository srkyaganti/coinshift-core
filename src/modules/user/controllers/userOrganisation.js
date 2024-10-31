const { Router } = require('express');
const Status = require('http-status');
const { omit } = require('ramda');
const container = require('../../../container');

module.exports = () => {
  const router = Router({ mergeParams: true });
  const {
    response: { Success },
    userContextMiddleware,
  } = container.cradle;
  const { userOrganisationService, userAccountOrganisationService, logger, authenticateMiddleware } = container.cradle;

  router.get('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        query: { status },
      } = req;
      logger.info(`Organization Details by ${userId} ${status && `and with status ${status}`}`);
      const orgDetails = await userOrganisationService.findAllOrganisationsByUserId(userId, { status });
      res.status(Status.OK).json(Success(orgDetails));
    } catch (e) {
      next(e);
    }
  });

  router.post('/bulk', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        body,
      } = req;
      logger.info(`Bulk Organization creation :: ${userId} ${JSON.stringify(body)}`);
      const organisationDetails = await userOrganisationService.bulkCreate({
        userId,
        ...body,
      });
      res.status(Status.CREATED).json(Success(organisationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:organisationSlug/invitation/confirmation', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId },
        params: { organisationSlug },
        body: { action },
      } = req;
      const actionProvided = action.toUpperCase();
      logger.info(`Organization confirmation invitation by ${userId} for organisation ${organisationSlug} : action : ${action}`);
      await userOrganisationService.acceptOrRejectInvitation(userId, organisationSlug, actionProvided);
      const actionToMsg = {
        ACCEPT: 'accepted',
        REJECT: 'rejected',
      };
      res.status(Status.OK).json(Success(`Invitation is ${actionToMsg[actionProvided]}}`));
    } catch (e) {
      next(e);
    }
  });

  router.post('/', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: userId, walletAddress },
        body,
      } = req;
      logger.info(`Create User Organization creation :: ${userId} ${JSON.stringify(body)}`);
      const organisationDetails = await userOrganisationService.createUserAndOrganisation({ walletAddress, userId, ...body });
      res.status(Status.CREATED).json(Success(organisationDetails));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/invitation/send', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        body: { invitees },
      } = req;
      logger.info(`Send Organization invitation to ${JSON.stringify(invitees)} for organisation ${organisationId}`);
      await userOrganisationService.sendInvitation({ userIds: invitees, organisationId });
      res.status(Status.OK).json(Success('Invitation is accepted'));
    } catch (e) {
      next(e);
    }
  });

  // router.patch('/admin/invitation/send', adminMiddleware, async (req, res, next) => {
  //   try {
  //     const {
  //       body: { invitees, organisationId },
  //     } = req;
  //     logger.info(`Send Organization invitation to ${JSON.stringify(invitees)} for organisation ${organisationId} via admin flow`);
  //     await userOrganisationService.sendInvitation({ userIds: invitees, organisationId });
  //     res.status(Status.OK).json(Success('Invitation is accepted'));
  //   } catch (e) {
  //     next(e);
  //   }
  // });

  router.get('/exist', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: { id: loggedInUser },
        query: { slug },
      } = req;
      const exist = await userOrganisationService.findUserOrgByUserIdOrgSlug(loggedInUser, req.organisationSlug);
      res.status(Status.OK).json(Success(exist));
    } catch (e) {
      next(e);
    }
  });

  router.get('/:slug/details', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user,
        params: { slug },
      } = req;
      let details = await userOrganisationService.getUserOrgDetails({ organisationSlug: slug, user });
      details = omit(['roleDetail'], details);
      res.status(Status.OK).json(Success(details));
    } catch (e) {
      next(e);
    }
  });

  router.get('/transactions', authenticateMiddleware, userContextMiddleware, async (req, res, next) => {
    try {
      const {
        user: {
          organisation: { id: organisationId },
        },
        query: filters,
      } = req;
      logger.info(`Transaction listing by:: ${organisationId}`);
      filters.organisationId = organisationId;
      const details = await userAccountOrganisationService.getTransactionsByOrgIdWithFilters({ ...filters, organisationId });
      res.status(Status.OK).json(Success(details));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
