const { create: createUser } = require('./user');
const { networkFee } = require('./networkFee');
const { create: createLabel, update: updateLabel } = require('./labels');
const { create: createToken } = require('./token');

module.exports = {
  post: {
    '/V1/users': createUser,
    '/V1/labels': createLabel,
    '/V1/tokens': createToken,
  },
  get: {
    '/V1/networkFee': networkFee,
  },
  put: {
    'V1/labels': updateLabel,
  },
};
