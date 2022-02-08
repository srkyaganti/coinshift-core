/* eslint-disable */
const { INTERNAL_SERVER_ERROR, BAD_REQUEST } = require('http-status');
/* istanbul ignore next */
module.exports =
  ({ logger, config, CustomError, response: { Fail } }) =>
  (err, req, res, next) => {
    // const { logger, config } = req.container.cradle
    if (err) {
      if (err instanceof CustomError) {
        /*
        In case the error has already been handled, we just transform the error
        to our return object.
      */
        logger.error(`CustomError :: `, err);
        return res.status(err.status).send(
          Fail({
            code: err.code,
            description: err.message,
            data: err.data,
            ...((config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
              message: err.message,
              stack: err.stack,
            }),
          })
        );
      }
      if (err.name === 'SequelizeUniqueConstraintError') {
        logger.error('SequelizeUniqueConstraintError :: ', err);
        return res.status(BAD_REQUEST).send(
          Fail({
            code: err.errors[0].type.split(' ').join('_'),
            description: err.errors[0].message,
            field: err.errors[0].path,
            ...((config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
              message: err.message,
              stack: err.stack,
            }),
          })
        );
      }
      const response = {
        type: 'InternalServerError',
        ...((config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
          message: err.message,
          stack: err.stack,
        }),
      };
      logger.error('InternalServerError :: ', err);

      res.status(INTERNAL_SERVER_ERROR).json(Fail(response));
    }
  };
