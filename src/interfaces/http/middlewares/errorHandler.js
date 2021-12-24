const { INTERNAL_SERVER_ERROR, BAD_REQUEST } = require('http-status');
/* istanbul ignore next */
module.exports =
  ({ logger, config, CustomError, response: { Fail } }) =>
  (err, req, res, next) => {
    // eslint-disable-line no-unused-vars
    // const { logger, config } = req.container.cradle
    if (err) {
      if (err instanceof CustomError) {
        /*
        In case the error has already been handled, we just transform the error
        to our return object.
      */
        logger.warn(err);
        return res.status(err.status).send(
          Fail(
            Object.assign(
              {
                type: err.code,
                description: err.message,
                data: err.data,
              },
              (config.env === 'development' ||
                config.env === 'staging' ||
                config.env === 'test') && {
                message: err.message,
                stack: err.stack,
              }
            )
          )
        );
      } else if (err.name === 'SequelizeUniqueConstraintError') {
        logger.warn(err);
        return res.status(BAD_REQUEST).send(
          Fail(
            Object.assign(
              {
                type: err.errors[0].type.split(' ').join('_'),
                description: err.errors[0].message,
                field: err.errors[0].path,
              },
              (config.env === 'development' || config.env === 'test') && {
                message: err.message,
                stack: err.stack,
              }
            )
          )
        );
      } else {
        logger.error(err);
        const response = Object.assign(
          {
            type: 'InternalServerError',
          },
          (config.env === 'development' || config.env === 'test') && {
            message: err.message,
            stack: err.stack,
          }
        );

        res.status(INTERNAL_SERVER_ERROR).json(Fail(response));
      }
    }
  };
