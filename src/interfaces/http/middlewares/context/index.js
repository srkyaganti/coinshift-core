const { post: userPostContext, get: userGetContext } = require('./userContext');
const { post: organizationPostContext, get: organizationGetContext, patch: organizationPatchContext } = require('./organizationContext');
const { post: rbacPostContext, get: rbacGetContext } = require('./rbacContext');
const { post: labelPostContext, put: labelPutContext, get: getLabelContext } = require('./labelContext');
const { post: accountPostContext, get: accountGetContext } = require('./accountContext');
const { get: userManagementGetContext } = require('./userManagementContext');
const { post: tokenPostContext, get: tokenGetContext, put: tokenPutContext } = require('./tokenContext');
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
    ...getLabelContext,
    ...tokenGetContext,
  },
  put: { ...labelPutContext, ...tokenPutContext },
  patch: { ...organizationPatchContext },
};
