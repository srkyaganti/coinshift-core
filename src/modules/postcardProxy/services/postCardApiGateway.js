const { define } = require('src/containerHelper');
const _ = require('lodash');

module.exports = define(
  'postCardApiGateway',
  ({
    config,
    constants: {
      URLS,
      POSTCARD_FAILED_TO_REQUEST_URL_ERROR,
      POSTCARD_FAILED_TO_CALL_ORG_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_GET_ORG_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_CALL_ACCOUNT_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_DEL_ORG_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS_ERROR,
      POSTCARD_FAILED_TO_CALL_REQUEST_URL_ERROR,
      POSTCARD_FAILED_TO_APPROVE_BOT_ERROR,
      POSTCARD_FAILED_TO_CALL_APPROVE_BOT_ERROR,
    },
    CustomError,
    httpClient,
    logger,
  }) => {
    const headers = {
      'Content-Type': 'application/json',
      'X-CLIENT-ID': config.postcard.clientId,
      'X-CLIENT-SECRET': config.postcard.clientSecret,
    };

    const POSTCARD_RESPONSE_STATUSES = {
      SUCCESS: 'SUCCESS',
      FAILURE: 'FAILURE',
    };
    const POSTCARD_INTEGRATION_LEVELS = {
      ORGANIZATION: 'ORGANIZATION',
      ACCOUNT: 'ACCOUNT',
    };

    function convertKeys(obj) {
      const newObj = {};
      for (const key in obj) {
        let newKey;

        // Apply specific transformations
        if (key === 'provider') {
          newKey = 'channelProvider';
        } else {
          // Default transformation: snake_case to camelCase
          newKey = _.camelCase(key);
        }

        newObj[newKey] = obj[key];
      }
      return newObj;
    }

    const requestBotAuthorizationURL = async ({ organisationId, accountId, userId, channelProvider }) => {
      const integrationLevel = accountId ? POSTCARD_INTEGRATION_LEVELS.ORGANIZATION : POSTCARD_INTEGRATION_LEVELS.ACCOUNT;
      return httpClient
        .post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.REQUEST_BOT_AUTHORIZATION_URL}`,
          headers,
          data: {
            provider: channelProvider,
            organisation_id: organisationId,
            account_id: accountId,
            account_type: integrationLevel,
            user_id: userId,
            name: 'slack perp',
            total_assets: 10,
            tags: ['perp', 'coinshift'],
          },
        })
        .then((response) => {
          if (response.data.status === POSTCARD_RESPONSE_STATUSES.SUCCESS) {
            logger.info(`Requested postcard Bot auth url: ${JSON.stringify({ organisationId, accountId, userId, channelProvider })}`);
            return response.data.data;
          }
          logger.info(
            `Failed to delete postcard org channels ${JSON.stringify({
              organisationId,
              accountId,
              userId,
              channelProvider,
            })} - response : ${JSON.stringify(response.data)}`
          );
          throw new CustomError(POSTCARD_FAILED_TO_REQUEST_URL_ERROR.code, POSTCARD_FAILED_TO_REQUEST_URL_ERROR.status);
        })
        .catch((err) => {
          logger.error(`Failed to call delete postcard org channels ${JSON.stringify({ organisationId, accountId, userId, channelProvider })}`, err);
          throw new CustomError(POSTCARD_FAILED_TO_CALL_REQUEST_URL_ERROR.code, POSTCARD_FAILED_TO_CALL_REQUEST_URL_ERROR.status);
        });
    };

    const approveCoinshiftBot = async ({ state, code, userId }) =>
      httpClient
        .post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.APRROVE_COINSHIFT_BOT}`,
          headers,
          data: {
            state,
            code,
            userId,
          },
        })
        .then((response) => {
          if (response.data.status === POSTCARD_RESPONSE_STATUSES.SUCCESS) {
            logger.info(`Requested postcard Bot auth url: ${JSON.stringify({ state, code, userId })}`);
            return response.data.data;
          }
          logger.info(
            `Failed to delete postcard org channels ${JSON.stringify({ state, code, userId })} - response : ${JSON.stringify(response.data)}`
          );
          throw new CustomError(POSTCARD_FAILED_TO_APPROVE_BOT_ERROR.code, POSTCARD_FAILED_TO_APPROVE_BOT_ERROR.status);
        })
        .catch((err) => {
          logger.error(`Failed to call delete postcard org channels ${JSON.stringify({ state, code, userId })}`, err);
          throw new CustomError(POSTCARD_FAILED_TO_CALL_APPROVE_BOT_ERROR.code, POSTCARD_FAILED_TO_CALL_APPROVE_BOT_ERROR.status);
        });

    const retrieveOrgChannels = async (organisationId) =>
      httpClient
        .get({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.GET_ORG_CHANNELS}`,
          headers,
        })
        .then((response) => {
          if (response.data.status === POSTCARD_RESPONSE_STATUSES.SUCCESS) {
            logger.info(`Fetched postcard org channels: ${organisationId}`);
            return convertKeys(response.data.data);
          }
          logger.info(`Failed to fetch postcard org channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
          throw new CustomError(POSTCARD_FAILED_TO_GET_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_GET_ORG_CHANNELS_ERROR.status);
        })
        .catch((err) => {
          logger.error(`Failed to call postcard org channels ${organisationId}`, err);
          throw new CustomError(POSTCARD_FAILED_TO_CALL_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_ORG_CHANNELS_ERROR.status);
        });

    const retrieveOrgAccountsChannels = async (organisationId) =>
      httpClient
        .get({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.GET_ACCOUNT_CHANNELS}`,
          headers,
        })
        .then((response) => {
          if (response.data.status === POSTCARD_RESPONSE_STATUSES.SUCCESS) {
            logger.info(`Fetched postcard account channels: ${organisationId}`);
            return convertKeys(response.data.data);
          }
          logger.info(`Failed to fetch postcard account channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
          throw new CustomError(POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS_ERROR.status);
        })
        .catch((err) => {
          logger.error(`Failed to call postcard account channels ${organisationId}`, err);
          throw new CustomError(POSTCARD_FAILED_TO_CALL_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_ACCOUNT_CHANNELS_ERROR.status);
        });

    const deleteOrgChannel = async (organisationId, provider) =>
      httpClient
        .post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.DELETE_ORG_CHANNEL}`,
          headers,
          data: {
            org_id: organisationId,
            integration_level: POSTCARD_INTEGRATION_LEVELS.ORGANIZATION,
            provider,
          },
        })
        .then((response) => {
          if (response.data.status === POSTCARD_RESPONSE_STATUSES.SUCCESS) {
            logger.info(`Deleted postcard org channels: ${organisationId}`);
            return true;
          }
          logger.info(`Failed to delete postcard org channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
          throw new CustomError(POSTCARD_FAILED_TO_DEL_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_DEL_ORG_CHANNELS_ERROR.status);
        })
        .catch((err) => {
          logger.error(`Failed to call delete postcard org channels ${organisationId}`, err);
          throw new CustomError(POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS_ERROR.status);
        });

    const deleteOrgAccountChannel = async (organisationId, accountId, provider) =>
      httpClient
        .post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.DELETE_ACCOUNT_CHANNEL}`,
          headers,
          data: {
            org_id: organisationId,
            account_id: accountId,
            integration_level: POSTCARD_INTEGRATION_LEVELS.ACCOUNT,
            provider,
          },
        })
        .then((response) => {
          if (response.data.status === POSTCARD_RESPONSE_STATUSES.SUCCESS) {
            logger.info(`Deleted postcard account channels: ${organisationId}`);
            return true;
          }
          logger.info(`Failed to delete postcard account channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
          throw new CustomError(POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS_ERROR.status);
        })
        .catch((err) => {
          logger.error(`Failed to call delete postcard account channels ${organisationId}`, err);
          throw new CustomError(POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS_ERROR.status);
        });

    return {
      requestBotAuthorizationURL,
      approveCoinshiftBot,
      retrieveOrgChannels,
      retrieveOrgAccountsChannels,
      deleteOrgChannel,
      deleteOrgAccountChannel,
    };
  }
);
