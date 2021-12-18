const logger = require('./logger')

module.exports = ({ config }) => {
  const _logger = logger({ config })
  let flgSilent = false

  return {
    info: (message) => {
      !flgSilent && _logger.log({ level: 'info', message })
    },
    debug: (message) => {
      !flgSilent && _logger.log({ level: 'debug', message })
    },
    warn: (message) => {
      !flgSilent && _logger.log({ level: 'warn', message })
    },
    error: (message, error) => {
      if (error && error instanceof Error) {
        error.message = `${message}  ${error.message}`
        !flgSilent &&
          _logger.log({ level: 'error', message})
      } else {
        if (error) {
          message = message + JSON.stringify(error)
        }
        !flgSilent && _logger.log({ level: 'error', message })
      }
    },
    silent: flg => {
      flgSilent = flg
    }
  }
}
