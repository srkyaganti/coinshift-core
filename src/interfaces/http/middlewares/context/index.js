const { post: userPostContext, get: userGetContext } = require('./userContext');
const { post: organizationPostContext, get: organizationGetContext, patch: organizationPatchContext } = require('./organizationContext');
const { post: rbacPostContext, get: rbacGetContext } = require('./rbacContext');
const { post: labelPostContext, put: labelPutContext } = require('./labelContext');
const { post: accountPostContext, get: accountGetContext } = require('./accountContext');
const { get: userManagementGetContext } = require('./userManagementContext');
const { post: tokenPostContext } = require('./tokenContext');
const { get: networkFeeGetContext } = require('./networkFeeContext');
const { get: snapshotGetContext } = require('./snapshotContext');

module.exports = {
  post: { ...userPostContext, ...labelPostContext, ...tokenPostContext, ...organizationPostContext, ...accountPostContext, ...rbacPostContext },
  get: {
    ...userGetContext,
    ...networkFeeGetContext,
    ...snapshotGetContext,
    ...organizationGetContext,
    ...accountGetContext,
    ...rbacGetContext,
    ...userManagementGetContext,
  },
  put: { ...labelPutContext },
  patch: { ...organizationPatchContext },
};
