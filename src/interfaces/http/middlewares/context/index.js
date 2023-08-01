const { post: userPostContext, get: userGetContext, put: userPutContext } = require('./userContext');
const {
  post: organisationPostContext,
  get: organisationGetContext,
  patch: organisationPatchContext,
  delete: organisationDeleteContext,
} = require('./organisationContext');

const { post: referralPostContext, patch: referralPatchContext, get: referralGetContext } = require('./referralContext');

const { post: organisationAccountPostContext, put: organisationAccountPutContext } = require('./organisationAccountContext');
const { post: rbacPostContext, get: rbacGetContext } = require('./rbacContext');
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
const { post: whitelistPostContext, get: whitelistGetContext, patch: whitelistPatchContext } = require('./whitelistContext');
const { post: postPortfolioHistoryContext, get: getPortfolioHistoryContext } = require('./portfolioHistoryContext');
const { post: postEnrichmentContext, get: getEnrichmentContext } = require('./enrichmentContext');
const { get: migrationGetContext, post: migrationPostContext } = require('./migrationContext');

module.exports = {
  post: {
    ...userPostContext,
    ...tokenPostContext,
    ...organisationPostContext,
    ...accountPostContext,
    ...rbacPostContext,
    ...contactPostContext,
    ...tagPostContext,
    ...transactionPostContext,
    ...notificationPostContext,
    ...userManagementPostContext,
    ...whitelistPostContext,
    ...organisationAccountPostContext,
    ...migrationPostContext,
    ...referralPostContext,
    ...postPortfolioHistoryContext,
    ...postEnrichmentContext,
  },
  get: {
    ...userGetContext,
    ...networkFeeGetContext,
    ...snapshotGetContext,
    ...organisationGetContext,
    ...accountGetContext,
    ...rbacGetContext,
    ...userManagementGetContext,
    ...tokenGetContext,
    ...healthCheckGetContext,
    ...contactGetContext,
    ...tagGetContext,
    ...transactionGetContext,
    ...notificationGetContext,
    ...whitelistGetContext,
    ...migrationGetContext,
    ...referralGetContext,
    ...getPortfolioHistoryContext,
    ...getEnrichmentContext,
  },
  put: {
    ...tokenPutContext,
    ...contactPutContext,
    ...notificationPutContext,
    ...organisationAccountPutContext,
    ...transactionPutContext,
    ...tagPutContext,
    ...userPutContext,
  },
  patch: {
    ...organisationPatchContext,
    ...whitelistPatchContext,
    ...referralPatchContext,
  },
  delete: {
    ...organisationDeleteContext,
    ...contactDeleteContext,
    ...tagDeleteContext,
  },
};
