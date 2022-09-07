const { Router } = require('express');
const Status = require('http-status');
const container = require('../../../container');

module.exports = () => {
  const router = Router();
  const {
    response: { Success },
    adminMiddleware,
    logger,
    affiliateService,
    referralService,
  } = container.cradle;

  /**
   * Create Affiliate Link
   */
  router.post('/', adminMiddleware, async (req, res, next) => {
    try {
      const { body } = req;

      logger.info(`Creating new referral link for affiliate: ${body.affiliate}`);
      const affiliateObject = await affiliateService.createAffiliateLink(body);

      res.status(Status.CREATED).json(Success(affiliateObject));
    } catch (e) {
      next(e);
    }
  });

  /**
   * Get All Affiliates with Referral Codes
   */
  router.get('/list', adminMiddleware, async (_, res, next) => {
    try {
      const result = await affiliateService.listAllAffiliates();
      res.status(Status.OK).json(Success(result));
    } catch (e) {
      next(e);
    }
  });

  /**
   * Deactivate One Referral Code
   */
  router.patch('/deactivate', adminMiddleware, async (req, res, next) => {
    try {
      const {
        body: { referralCode },
      } = req;
      await referralService.deactivateReferralCode({ referralCode });
      res.status(Status.OK).json(Success('Referral code deactivated successfully'));
    } catch (e) {
      next(e);
    }
  });

  /**
   * Get Stats by Referral Affiliate
   */
  router.get('/stats', adminMiddleware, async (req, res, next) => {
    try {
      const { query } = req;
      const referralStats = await affiliateService.getAffiliateStats(query);
      res.status(Status.OK).json(Success(referralStats));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
