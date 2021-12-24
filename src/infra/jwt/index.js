const { sign, verify: _verify } = require('jsonwebtoken');

module.exports = ({ config }) => {
  const signin = (payload, secretKey, options = {}) => {
    return sign(payload, secretKey, options);
  };

  const verify = (token, secretKey) => {
    return _verify(token, secretKey);
  };

  return {
    signin,
    verify,
  };
};
