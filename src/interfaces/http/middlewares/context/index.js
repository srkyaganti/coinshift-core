const { post: userPostContext, get: userGetContext } = require('./userContext');
const { post: organizationPostContext, get: organizationGetContext, patch: organizationPatchContext } = require('./organizationContext');
const { post: rbacPostContext, get: rbacGetContext } = require('./rbacContext');
const { post: labelPostContext, put: labelPutContext, get: getLabelContext } = require('./labelContext');
const { post: accountPostContext, get: accountGetContext } = require('./accountContext');
const { get: userManagementGetContext } = require('./userManagementContext');
const { post: tokenPostContext, get: tokenGetContext, put: tokenPutContext } = require('./tokenContext');
const { get: networkFeeGetContext } = require('./networkFeeContext');
const { get: snapshotGetContext } = require('./snapshotContext');
const { get: healthCheckGetContext } = require('./healthCheckContext');
const { post: contactPostContext, put: contactPutContext, get: contactGetContext } = require('./contactContext');
const { get: tagGetContext, post: tagPostContext } = require('./tagContext');
const { post: transactionPostContext, get: transactionGetContext } = require('./transactionContext');

module.exports = {
  post: {
    ...userPostContext,
    ...labelPostContext,
    ...tokenPostContext,
    ...organizationPostContext,
    ...accountPostContext,
    ...rbacPostContext,
    ...contactPostContext,
    ...tagPostContext,
    ...transactionPostContext,
    ...transactionGetContext,
  },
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
    ...healthCheckGetContext,
    ...contactGetContext,
    ...tagGetContext,
  },
  put: { ...labelPutContext, ...tokenPutContext, ...contactPutContext },
  patch: { ...organizationPatchContext },
};
