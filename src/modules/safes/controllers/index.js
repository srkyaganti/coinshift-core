import { Router } from 'express'
const Status = require("http-status");
const container = require("../../../container");

module.exports = () => {
  const router = Router();
  const { response: { Success } } = container.cradle;
  const { safeService, organizationService, logger } = container.cradle;

  router.post("/", async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`Post safe payload :: ${JSON.stringify(body)}`)
      await safeService.createSafe(body);
      res.status(Status.OK).json(Success("Safe created successfully"));
    } catch (e) {
      next(e);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      const { query } = req;
      const { safeAddress } = query
      logger.info(`Get safe by safeAddress :: ${safeAddress}`)
      let safeDetails = await safeService.findSafeBySafeAddress(safeAddress);
      res.status(Status.OK).json(Success(safeDetails));
    } catch (e) {
      next(e);
    }
  });

  return router
};
