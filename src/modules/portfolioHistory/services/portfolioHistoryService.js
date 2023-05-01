const { define } = require('src/containerHelper');
const { buildCreatePortfolioHistoryData } = require('./utils');

module.exports = define(
  'portfolioHistoryService',
  ({
    config,
    constants: { events, URLS, RUNTIME_ERROR, NOTIFICATION_LIST, PORTFOLIO_HISTORY_ERROR, FAILED_TO_GET_PORTFOLIO_HISTORY_ERROR },
    CustomError,
    eventService,
    httpClient,
    logger,
    notificationService,
    organisationService,
    userService,
  }) => {
    const headers = {
      'Content-Type': 'application/json',
      'x-client-id': config.portfolioHistory.clientId,
      'x-client-secret': config.portfolioHistory.clientSecret,
    };

    const createPortfolioHistoryRequest = async ({ data: configData, userId, organisationId }) => {
      /**
       * data from frontend:
       * accounts: [{networkId: '', accountRefId: '', accountAddress: '}]
       * startDate: '2021-01-01',
       * endDate: '2021-01-31',
       * currencies: ['USD', 'EUR'],
       * interval: 'MONTHLY',
       */

      const accountsData = configData.accounts;
      const organisationData = await organisationService.findOrgById(organisationId);
      const userData = await userService.findUserByUserId(userId);

      const formedData = buildCreatePortfolioHistoryData(organisationId, userId, configData, accountsData, organisationData, userData);
      return httpClient
        .post({
          url: `${config.portfolioHistory.endpoint}/${URLS.PORTFOLIO_HISTORY_SERVICE.JOBS}`,
          data: formedData,
          headers,
        })
        .then((response) => {
          logger.info('Successfully created portfolio history request');
          return response.data;
        })
        .catch((err) => {
          logger.error(`Failed to create portfolio history request with error`, err);
          throw new CustomError(PORTFOLIO_HISTORY_ERROR.code, PORTFOLIO_HISTORY_ERROR.status);
        });
    };

    const getPortfolioHistoryById = async ({ jobId }) =>
      httpClient
        .get({
          url: `${config.portfolioHistory.endpoint}/${URLS.PORTFOLIO_HISTORY_SERVICE.JOBS}/${jobId}`,
          headers,
        })
        .then((response) => {
          logger.info(`Fetched portfolio history request for id: ${jobId}`);
          return response.data;
        })
        .catch((err) => {
          logger.error(`Failed to fetch portfolio history request for id: ${jobId}`, err);
          throw new CustomError(FAILED_TO_GET_PORTFOLIO_HISTORY_ERROR.code, FAILED_TO_GET_PORTFOLIO_HISTORY_ERROR.status);
        });

    const listPortfolioHistoryRequests = async ({ organisationId }) => {
      const tenantId = 'COINSHIFT_CORE';
      return httpClient
        .get({
          url: `${config.portfolioHistory.endpoint}/${URLS.PORTFOLIO_HISTORY_SERVICE.JOBS}?tenant=${tenantId}&subTenantId=${organisationId}`,
          headers,
        })
        .then((response) => {
          logger.info(`Fetched portfolio history request data for tenantId: ${tenantId} and subTenantId: ${organisationId}`);
          return response.data;
        })
        .catch((err) => {
          logger.error(`Failed to fetch portfolio history request data for tenantId: ${tenantId} and subTenantId ${organisationId}`, err);
          throw new CustomError(FAILED_TO_GET_PORTFOLIO_HISTORY_ERROR.code, FAILED_TO_GET_PORTFOLIO_HISTORY_ERROR.status);
        });
    };

    const portfolioHistoryNotificationHandler = async ({ eventName, data }) => {
      logger.info(`portfolioHistoryNotificationHandler init ${eventName} ${JSON.stringify(data)}`);

      const { notificationType } = data;
      const notificationName = NOTIFICATION_LIST[eventName];
      return notificationService.sendNotification(notificationName, notificationType, { userId: data.userId, ...data });
    };

    return {
      createPortfolioHistoryRequest,
      getPortfolioHistoryById,
      listPortfolioHistoryRequests,
      portfolioHistoryNotificationHandler: eventService.subscribeToAppEvent(
        [events.PORTFOLIO_HISTORY.SUBMITTED, events.PORTFOLIO_HISTORY.SUCCESSFUL, events.PORTFOLIO_HISTORY.FAILED],
        portfolioHistoryNotificationHandler
      ),
    };
  }
);
