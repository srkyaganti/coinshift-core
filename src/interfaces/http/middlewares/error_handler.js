import { INTERNAL_SERVER_ERROR, BAD_REQUEST } from 'http-status'
/* istanbul ignore next */
module.exports = ({
  logger,
  config,
  CustomError,
  response: { Fail }
}) => async (err, req, res, next) => {
  // eslint-disable-line no-unused-vars
  // const { logger, config } = req.container.cradle
  if (err) {
    if (err instanceof CustomError) {
      /*
        In case the error has already been handled, we just transform the error
        to our return object.
      */
      logger.warn(err)
      return res.status(err.status).send(
        await Fail(
          Object.assign(
            {
              type: err.code,
              description: err.message,
              data: err.data
            },
            (config.env === 'development' || config.env === 'staging' || config.env === 'test') && {
              message: err.message,
              stack: err.stack
            }
          ), req?.user?.language_master?.languageShortName || err.lang || 'en_US'
        )
      )
    } else if (err.name === 'SequelizeUniqueConstraintError') {
      logger.warn(err)
      return res.status(BAD_REQUEST).send(
        await Fail(
          Object.assign(
            {
              type: err.errors[0].type.split(' ').join('_'),
              description: err.errors[0].message,
              field: err.errors[0].path
            },
            (config.env === 'development' || config.env === 'test') && {
              message: err.message,
              stack: err.stack
            }
          ), req?.user?.language_master?.languageShortName
        )
      )
    } else {
      logger.error(err)
      const response = Object.assign(
        {
          type: 'InternalServerError'
        },
        (config.env === 'development' || config.env === 'test') && {
          message: err.message,
          stack: err.stack
        }
      )

      res.status(INTERNAL_SERVER_ERROR).json(await Fail(response, req?.user?.language_master?.languageShortName))
    }
  }
}