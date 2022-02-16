module.exports =
  ({ logger }) =>
  (req, res, next) => {
    res.on('finish', () => {
      logger.info(`${performance.now() - req.performance.start} milliseconds time taken to complete the api`);
    });
    next();
  };
