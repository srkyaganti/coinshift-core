const { sign, verify: _verify } = require('jsonwebtoken');

module.exports = () => {
  const signin = (payload, secretKey, options = {}) =>
    sign(payload, secretKey, options);

  const verify = (token, secretKey) => _verify(token, secretKey);

  return {
    signin,
    verify,
  };
};
