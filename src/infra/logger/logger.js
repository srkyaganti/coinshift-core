const { createLogger, transports: _transports, format } = require('winston');

module.exports = ({ config }) => {
  if (config.env === 'development') {
    return createLogger({
      format: format.combine(
        format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        format.colorize({ all: true }),
        format.splat(),
        format.errors({ stack: true }),
        format.timestamp(),
        format.json()
      ),
      transports: [new _transports.Console({ level: 'debug', format: format.simple() })],
    });
  }
  return createLogger({
    format: format.combine(
      format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      format.splat(),
      format.errors({ stack: true }),
      format.timestamp(),
      format.json()
    ),
    transports: [new _transports.Console({ level: 'debug', format: format.simple() })],
  });
};
