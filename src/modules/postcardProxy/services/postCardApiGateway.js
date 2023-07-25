const { define } = require('src/containerHelper');

module.exports = define(
  'postCardApiGateway',
  ({
    config,
    constants: {
      URLS,
      POSTCARD_FAILED_TO_REQUEST_URL,
      POSTCARD_FAILED_TO_CALL_GET_ORG_CHANNELS,
      POSTCARD_FAILED_TO_GET_ORG_CHANNELS,
      POSTCARD_FAILED_TO_CALL_GET_ACCOUNT_CHANNELS,
      POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS,
      POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS,
      POSTCARD_FAILED_TO_DEL_ORG_CHANNELS,
      POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS,
      POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS,
      POSTCARD_FAILED_TO_CALL_REQUEST_URL,
      POSTCARD_FAILED_TO_APPROVE_BOT,
      POSTCARD_FAILED_TO_CALL_APPROVE_BOT,
      POSTCARD_SERVICE,
    },
    CustomError,
    httpClient,
    logger,
    utils,
    organisationService,
  }) => {
    const headers = {
      'Content-Type': 'application/json',
      'X-CLIENT-ID': config.postcard.clientId,
      'X-CLIENT-SECRET': config.postcard.clientSecret,
    };

    const logError = ({ message, body, responseData, err }) => {
      let logMessage = `pc_proxy::${message}`;
      if (body) {
        logMessage = `${logMessage}. body: ${JSON.stringify(body)}`;
      }

      if (responseData) {
        logMessage = `${logMessage}::response: ${JSON.stringify(responseData)}`;
      }

      if (err) {
        logger.error(logMessage, err);
      } else {
        logger.error(logMessage);
      }
    };

    const requestBotAuthorizationURL = async ({ organisationId, accountId, userId, provider, slug }) => {
      const API_PATH = URLS.POSTCARD_SERVICE.REQUEST_BOT_AUTHORIZATION_URL;
      const integrationLevel = accountId
        ? POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.account
        : POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.organisation;

      const body = {
        provider,
        organisation_id: organisationId,
        account_id: accountId,
        integration_level: integrationLevel,
        user_id: userId,
        name: `${slug}_${provider}_bot_setup`,
        total_assets: 10,
        tags: [slug],
      };
      try {
        const response = await httpClient.post({
          url: `${config.postcard.endpoint}/${API_PATH}`,
          headers,
          data: body,
        });
        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          return response.data.data;
        }
        logError({ message: `failed operation: request_bot_authorization_url`, body, responseData: response.data });
        throw new CustomError(POSTCARD_FAILED_TO_REQUEST_URL.code, POSTCARD_FAILED_TO_REQUEST_URL.status, response.data.message);
      } catch (err) {
        if (err instanceof CustomError) {
          throw err;
        } else {
          logError({ message: `failed to call api: request_bot_authorization_url`, body, err });
          throw new CustomError(POSTCARD_FAILED_TO_CALL_REQUEST_URL.code, POSTCARD_FAILED_TO_CALL_REQUEST_URL.status);
        }
      }
    };

    const approveCoinshiftBot = async ({ state, code, provider }) => {
      const API_PATH = URLS.POSTCARD_SERVICE.APPROVE_COINSHIFT_BOT;
      const body = {
        provider,
        recipient_auth_parameters: {
          state,
          code,
        },
      };
      try {
        const response = await httpClient.post({
          url: `${config.postcard.endpoint}/${API_PATH}`,
          headers,
          data: body,
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          const { data } = response.data;
          const orgDetails = await organisationService.findOrgById(data?.subtenantId);
          return { ...response.data.data, org: orgDetails };
        }
        logError({ message: `failed operation: approve_coinshift_bot`, body, responseData: response.data });
        throw new CustomError(POSTCARD_FAILED_TO_APPROVE_BOT.code, POSTCARD_FAILED_TO_APPROVE_BOT.status, response.data.message);
      } catch (err) {
        if (err instanceof CustomError) {
          throw err;
        } else {
          logError({ message: `failed to call api: approve_coinshift_bot`, body, err });
          throw new CustomError(POSTCARD_FAILED_TO_CALL_APPROVE_BOT.code, POSTCARD_FAILED_TO_CALL_APPROVE_BOT.status);
        }
      }
    };

    const retrieveOrgChannels = async (organisationId) => {
      const API_PATH = URLS.POSTCARD_SERVICE.GET_ORG_CHANNELS;
      const url = `${config.postcard.endpoint}/${API_PATH}?filters=&integration_level=organisation&organisation_id=${organisationId}`;
      try {
        const response = await httpClient.get({
          url,
          headers,
        });
        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          return response.data.data.map((d) => utils.convertKeysToCamelCase(d));
        }
        logError({ message: `failed to fetch: get_org_channels. url: ${url}`, responseData: response.data });
        throw new CustomError(POSTCARD_FAILED_TO_GET_ORG_CHANNELS.code, POSTCARD_FAILED_TO_GET_ORG_CHANNELS.status, response.data.message);
      } catch (err) {
        if (err instanceof CustomError) {
          throw err;
        } else {
          logError({ message: `failed to call api: get_org_channels. url: ${url}`, err });
          throw new CustomError(POSTCARD_FAILED_TO_CALL_GET_ORG_CHANNELS.code, POSTCARD_FAILED_TO_CALL_GET_ORG_CHANNELS.status);
        }
      }
    };

    const retrieveOrgAccountsChannels = async (organisationId) => {
      const API_PATH = URLS.POSTCARD_SERVICE.GET_ACCOUNT_CHANNELS;
      const url = `${config.postcard.endpoint}/${API_PATH}?filters=&integration_level=account&organisation_id=${organisationId}`;
      try {
        const response = await httpClient.get({
          url,
          headers,
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          return response.data.data.map((d) => utils.convertKeysToCamelCase(d));
        }
        logError({ message: `failed to fetch: get_account_channels. url: ${url}`, responseData: response.data });
        throw new CustomError(POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS.code, POSTCARD_FAILED_TO_GET_ACCOUNT_CHANNELS.status, response.data.message);
      } catch (err) {
        if (err instanceof CustomError) {
          throw err;
        } else {
          logError({ message: `failed to call api: get_account_channels. url: ${url}`, err });
          throw new CustomError(POSTCARD_FAILED_TO_CALL_GET_ACCOUNT_CHANNELS.code, POSTCARD_FAILED_TO_CALL_GET_ACCOUNT_CHANNELS.status);
        }
      }
    };

    const deleteOrgChannel = async (organisationId, provider) => {
      const API_PATH = URLS.POSTCARD_SERVICE.DELETE_CHANNEL;
      const url = `${config.postcard.endpoint}/${API_PATH}?integration_level=${POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.organisation}&provider=${provider}&organisation_id=${organisationId}&filter=`;
      try {
        const response = await httpClient.post({
          url,
          headers,
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          return true;
        }
        logError({ message: `failed operation: delete_org_channel. url: ${url}`, responseData: response.data });
        throw new CustomError(POSTCARD_FAILED_TO_DEL_ORG_CHANNELS.code, POSTCARD_FAILED_TO_DEL_ORG_CHANNELS.status, response.data.message);
      } catch (err) {
        if (err instanceof CustomError) {
          throw err;
        } else {
          logError({ message: `failed to call api: delete_org_channel. url: ${url}`, err });
          throw new CustomError(POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS.code, POSTCARD_FAILED_TO_CALL_DEL_ORG_CHANNELS.status);
        }
      }
    };

    const deleteOrgAccountChannel = async (organisationId, accountId, provider) => {
      const API_PATH = URLS.POSTCARD_SERVICE.DELETE_CHANNEL;
      const url = `${config.postcard.endpoint}/${API_PATH}?integration_level=${POSTCARD_SERVICE.POSTCARD_INTEGRATION_LEVELS.account}&provider=${provider}&organisation_id=${organisationId}&filter=${accountId}`;
      try {
        const response = await httpClient.post({
          url,
          headers,
        });

        if (response.data.status === POSTCARD_SERVICE.POSTCARD_RESPONSE_STATUSES.SUCCESS) {
          return true;
        }
        logError({ message: `failed operation: delete_org_account_channel. url: ${url}`, responseData: response.data });
        throw new CustomError(POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS.code, POSTCARD_FAILED_TO_DEL_ACCOUNT_CHANNELS.status, response.data.message);
      } catch (err) {
        if (err instanceof CustomError) {
          throw err;
        } else {
          logError({ message: `failed to call api: delete_org_account_channel. url: ${url}`, err });
          throw new CustomError(POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS.code, POSTCARD_FAILED_TO_CALL_DEL_ACCOUNT_CHANNELS.status);
        }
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
