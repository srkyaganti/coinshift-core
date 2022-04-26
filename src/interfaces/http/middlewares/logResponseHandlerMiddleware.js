module.exports =
  ({ logger }) =>
  (req, res, next) => {
    res.on('finish', () => {
      if (
        req.originalUrl.indexOf('/docs') === -1 &&
        req.originalUrl.indexOf('/health/status') === -1 &&
        req.originalUrl.indexOf('/favicon.ico') === -1
      ) {
        logger.info(`${performance.now() - req.performance.start} milliseconds time taken to complete the api ${req.originalUrl}`);
      }
    });
    next();
  };
