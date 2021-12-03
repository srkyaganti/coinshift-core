const { Router } = require("express");
const Status = require("http-status");
const container = require("../../../container");

module.exports = () => {
  const router = Router();
  const {
    response: { Success, Fail },
  } = container.cradle;

  router.get("/status", async (req, res, next) => {
    try {
      return res.status(Status.OK).json(Success('OK'));
    } catch (e) {
      next(e);
    }
  });

  return router;
};
