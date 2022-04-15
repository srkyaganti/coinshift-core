const { post: userPostContext, get: userGetContext } = require('./userContext');
const {
  post: organisationPostContext,
  get: organisationGetContext,
  patch: organisationPatchContext,
  delete: organisationDeleteContext,
} = require('./organisationContext');
const { post: rbacPostContext, get: rbacGetContext } = require('./rbacContext');
const { post: labelPostContext, put: labelPutContext, get: getLabelContext } = require('./labelContext');
const { post: accountPostContext, get: accountGetContext } = require('./accountContext');
const { get: userManagementGetContext, post: userManagementPostContext } = require('./userManagementContext');
const { post: tokenPostContext, get: tokenGetContext, put: tokenPutContext } = require('./tokenContext');
const { get: networkFeeGetContext } = require('./networkFeeContext');
const { get: snapshotGetContext } = require('./snapshotContext');
const { get: healthCheckGetContext } = require('./healthCheckContext');
const { post: contactPostContext, put: contactPutContext, get: contactGetContext, delete: contactDeleteContext } = require('./contactContext');
const { get: tagGetContext, post: tagPostContext, delete: tagDeleteContext, put: tagPutContext } = require('./tagContext');
const { post: transactionPostContext, get: transactionGetContext, put: transactionPutContext } = require('./transactionContext');
const { post: notificationPostContext, get: notificationGetContext, put: notificationPutContext } = require('./notificationContext');

module.exports = {
  post: {
    ...userPostContext,
    ...labelPostContext,
    ...tokenPostContext,
    ...organisationPostContext,
    ...accountPostContext,
    ...rbacPostContext,
    ...contactPostContext,
    ...tagPostContext,
    ...transactionPostContext,
    ...notificationPostContext,
    ...userManagementPostContext,
  },
  get: {
    ...userGetContext,
    ...networkFeeGetContext,
    ...snapshotGetContext,
    ...organisationGetContext,
    ...accountGetContext,
    ...rbacGetContext,
    ...userManagementGetContext,
    ...getLabelContext,
    ...tokenGetContext,
    ...healthCheckGetContext,
    ...contactGetContext,
    ...tagGetContext,
    ...transactionGetContext,
    ...notificationGetContext,
  },
  put: { ...labelPutContext, ...tokenPutContext, ...contactPutContext, ...notificationPutContext, ...transactionPutContext, ...tagPutContext },
  patch: { ...organisationPatchContext },
  delete: { ...organisationDeleteContext, ...contactDeleteContext, ...tagDeleteContext },
};
