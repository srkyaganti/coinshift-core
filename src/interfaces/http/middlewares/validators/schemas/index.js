const { create: createUser } = require('./user');
const { networkFee } = require('./networkFee');
const { create: createLabel, update: updateLabel } = require('./labels');
const { create: createToken } = require('./token');
const { getSnapShot } = require('./snapshot');
const { createOrg, existence, sendInvitation } = require('./organization');
const { createAccounts } = require('./accounts');

module.exports = {
  post: {
    '/V1/users': createUser,
    '/V1/labels': createLabel,
    '/V1/tokens': createToken,
    '/V1/users/organizations/bulk': createOrg,
    '/V1/users/organizations/accounts/bulk': createAccounts,
  },
  get: {
    '/V1/networkFee': networkFee,
    '/V1/snapshot': getSnapShot,
    '/V1/organizations/existence': existence,
  },
  put: {
    '/V1/labels': updateLabel,
  },
  patch: {
    '/V1/users/organizations/:organizationId/invitation/send': sendInvitation,
  },
};
