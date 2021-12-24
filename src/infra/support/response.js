const { assoc } = require('ramda');

module.exports = ({ config }) => {
  const defaultResponse = (success = true) => ({
    success,
    version: config.version,
    date: new Date(),
  });

  const Success = (data) => assoc('data', data, defaultResponse(true));

  const Fail = (data) => assoc('error', data, defaultResponse(false));

  return {
    Success,
    Fail,
  };
};
