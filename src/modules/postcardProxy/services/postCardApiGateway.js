const { define } = require('src/containerHelper');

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
      POSTCARD_SERVICE,
    },
    CustomError,
    httpClient,
    logger,
    utils,
  }) => {
    const headers = {
      'Content-Type': 'application/json',
      'X-CLIENT-ID': config.postcard.clientId,
      'X-CLIENT-SECRET': config.postcard.clientSecret,
    };

    function convertKeys(obj) {
      const newObj = {};
      for (const key in obj) {
        let newKey;

        // Apply specific transformations
        if (key === 'provider') {
          newKey = 'channelProvider';
          newObj[newKey] = obj[key];
        } else {
          newObj[key] = obj[key];
        }
      }

      return utils.convertKeysToCamelCase(newObj);
    }

    const requestBotAuthorizationURL = async ({ organisationId, accountId, userId, channelProvider }) => {
      const integrationLevel = accountId
        ? POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.account
        : POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.organisation;

      const body = {
        provider: channelProvider,
        organisation_id: organisationId,
        account_id: accountId || 'zzz',
        integration_level: integrationLevel,
        user_id: userId,
        name: 'slack bot setup',
        total_assets: 10,
        tags: ['perp', 'coinshift', 'defi'],
      };

      logger.info(`requestBotAuthorizationURL: ${JSON.stringify(body)}`);
      try {
        const response = await httpClient.post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.REQUEST_BOT_AUTHORIZATION_URL}`,
          headers,
          data: body,
        });
        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          logger.info(`Requested postcard Bot auth url: ${JSON.stringify(body)} - response : ${JSON.stringify(response.data)}`);
          return response.data.data;
        }
        logger.error(`Postcard-proxy: Failed to Bot auth url: ${JSON.stringify(body)} - response : ${JSON.stringify(response.data)}`);
        throw new CustomError(POSTCARD_FAILED_TO_REQUEST_URL_ERROR.code, POSTCARD_FAILED_TO_REQUEST_URL_ERROR.status);
      } catch (err) {
        logger.error(`Failed to call delete postcard org channels ${JSON.stringify(body)}`, err);
        throw new CustomError(POSTCARD_FAILED_TO_CALL_REQUEST_URL_ERROR.code, POSTCARD_FAILED_TO_CALL_REQUEST_URL_ERROR.status);
      }
    };

    const approveCoinshiftBot = async ({ state, code, provider }) => {
      const body = {
        provider,
        recipient_auth_parameters: {
          state,
          code,
        },
      };
      logger.info(`approveCoinshiftBot: ${JSON.stringify(body)}`);
      try {
        const response = await httpClient.post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.APRROVE_COINSHIFT_BOT}`,
          headers,
          data: body,
        });
        logger.info(`Requested postcard Bot auth url: ${JSON.stringify(body)} - response : ${JSON.stringify(response.data)}`);

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          return response.data.data;
        }
        logger.info(`Failed to approve cs-bot ${JSON.stringify(body)} - response : ${JSON.stringify(response.data)}`);
        throw new CustomError(POSTCARD_FAILED_TO_APPROVE_BOT_ERROR.code, POSTCARD_FAILED_TO_APPROVE_BOT_ERROR.status);
      } catch (err) {
        logger.error(`Failed to call approve cs-Bot api ${JSON.stringify(body)}`, err);
        throw new CustomError(POSTCARD_FAILED_TO_CALL_APPROVE_BOT_ERROR.code, POSTCARD_FAILED_TO_CALL_APPROVE_BOT_ERROR.status);
      }
    };

    const retrieveOrgChannels = async (organisationId) => {
      try {
        const url = `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.GET_ORG_CHANNELS}?filters=&integration_level=organisation&organisation_id=${organisationId}`;
        const response = await httpClient.get({
          url,
          headers,
        });
        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          logger.info(`Fetched successfully postcard org channels: ${organisationId} - response ${JSON.stringify(response.data)}`);
          return response.data.data.map((d) => convertKeys(d));
        }
        logger.error(`Failed to fetch postcard org channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
        throw new CustomError(POSTCARD_FAILED_TO_GET_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_GET_ORG_CHANNELS_ERROR.status);
      } catch (err) {
        logger.error(`Failed to call postcard org channels ${organisationId}`, err);
        throw new CustomError(POSTCARD_FAILED_TO_CALL_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_ORG_CHANNELS_ERROR.status);
      }
    };

    const retrieveOrgAccountsChannels = async (organisationId) => {
      try {
        const response = await httpClient.get({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.GET_ACCOUNT_CHANNELS}?filters=&integration_level=account&organisation_id=${organisationId}`,
          headers,
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          logger.info(`Fetched postcard account channels: ${organisationId}`);
          return response.data.data.map((d) => convertKeys(d));
        }
        logger.info(`Failed to fetch postcard account channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
        throw new CustomError(POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS_ERROR.status);
      } catch (err) {
        logger.error(`Failed to call postcard account channels ${organisationId}`, err);
        throw new CustomError(POSTCARD_FAILED_TO_CALL_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_ACCOUNT_CHANNELS_ERROR.status);
      }
    };

    const deleteOrgChannel = async (organisationId, provider) => {
      try {
        const response = await httpClient.post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.DELETE_ORG_CHANNEL}`,
          headers,
          data: {
            org_id: organisationId,
            integration_level: POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.ORGANIZATION,
            provider,
          },
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          logger.info(`Deleted postcard org channels: ${organisationId}`);
          return true;
        }
        logger.info(`Failed to delete postcard org channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
        throw new CustomError(POSTCARD_FAILED_TO_DEL_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_DEL_ORG_CHANNELS_ERROR.status);
      } catch (err) {
        logger.error(`Failed to call delete postcard org channels ${organisationId}`, err);
        throw new CustomError(POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS_ERROR.status);
      }
    };

    const deleteOrgAccountChannel = async (organisationId, accountId, provider) => {
      try {
        const response = await httpClient.post({
          url: `${config.postcard.endpoint}/${URLS.POSTCARD_SERVICE.DELETE_ACCOUNT_CHANNEL}`,
          headers,
          data: {
            org_id: organisationId,
            account_id: accountId,
            integration_level: POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.ACCOUNT,
            provider,
          },
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          logger.info(`Deleted postcard account channels: ${organisationId}`);
          return true;
        }
        logger.info(`Failed to delete postcard account channels ${organisationId}- response : ${JSON.stringify(response.data)}`);
        throw new CustomError(POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS_ERROR.status);
      } catch (err) {
        logger.error(`Failed to call delete postcard account channels ${organisationId}`, err);
        throw new CustomError(POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS_ERROR.code, POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS_ERROR.status);
      }
    };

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
