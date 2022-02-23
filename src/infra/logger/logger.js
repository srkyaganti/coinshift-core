const { createLogger, transports: _transports, format } = require('winston');

module.exports = () =>
  createLogger({
    format: format.combine(
      format.timestamp({
        format: 'YYYY-MM-DD HH:mm:ss',
      }),
      format.colorize({
        all: true,
      }),
      format.splat(),
      format.errors({ stack: true }),
      format.timestamp(),
      format.json()
    ),
    transports: [
      new _transports.Console({
        format: format.combine(
          format.colorize({
            all: true,
          }),
          format.simple()
        ),
      }),
    ],
  });
