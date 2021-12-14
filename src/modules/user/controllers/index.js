import { Router } from 'express'
const Status = require("http-status");
const container = require("../../../container");

module.exports = () => {
  const router = Router();
  const { response: { Success } } = container.cradle;
  const { userService, logger } = container.cradle;

  router.post("/", async (req, res, next) => {
    try {
      const { body } = req;
      logger.info(`User Registration payload :: ${JSON.stringify(body)}`)
      let response = await userService.createUser(body);
      res.status(Status.OK).json(Success(response));
    } catch (e) {
      next(e);
    }
  });

  return router
};
