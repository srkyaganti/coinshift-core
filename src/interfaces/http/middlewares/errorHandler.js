/* eslint-disable */
const { INTERNAL_SERVER_ERROR, BAD_REQUEST } = require('http-status');
/* istanbul ignore next */
module.exports =
  ({ config, CustomError, response: { Fail }, logger }) =>
  (err, req, res, next) => {
    if (err) {
      if (err instanceof CustomError) {
        /*
        In case the error has already been handled, we just transform the error
        to our return object.
      */
        return res.status(err.status).send(
          Fail({
            code: err.code,
            description: err.message,
            data: err.data,
            ...((config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
              stack: err.stack,
            }),
          })
        );
      }
      if (err.name === 'SequelizeUniqueConstraintError') {
        console.log(err.parent.sqlMessage);
        return res.status(BAD_REQUEST).send(
          Fail({
            code: err.errors[0].type.split(' ').join('_'),
            description: err.parent.sqlMessage,
            field: err.errors.map((err) => err.path),
            ...((config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
              message: err.message,
              stack: err.stack,
            }),
          })
        );
      }
      logger.error(err.message, err);
      const response = {
        type: 'InternalServerError',
        ...((config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
          message: err.message,
          stack: err.stack,
        }),
      };
      res.status(INTERNAL_SERVER_ERROR).json(Fail(response));
    }
  };
