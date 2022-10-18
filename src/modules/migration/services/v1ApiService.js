const { define } = require('src/containerHelper');

module.exports = define('v1ApiService', ({ logger, httpClient, constants: { URLS, RUNTIME_ERROR }, config, CustomError }) => {
  const getV1Safes = async ({ walletAddress, networkIds }) => {
    const v1Safes = [];
    for (const networkId of networkIds) {
      const v1SafesResponse = await httpClient
        .get({
          url: `${config.coinshiftV1.endpoint}/${URLS.COINSHIFT_V1.GET_ENCRYPTION_KEY_DATA}?owner=${walletAddress}&status=1&networkId=${networkId}`,
        })
        .catch();
      if (!v1SafesResponse?.data) {
        logger.error(`Unable to get safes from v1 for wallet address ${walletAddress}`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Unable to get safes from v1 for wallet address ${walletAddress}`);
      }
      v1Safes.push(...v1SafesResponse.data.safes.map((safe) => safe.safeAddress));
    }
    return v1Safes;
  };

  const getV1SafeData = async ({ walletAddress, networkId, safeAddress }) => {
    let v1SafeData = {};
    let v1SafesResponse = await httpClient
      .get({
        url: `${config.coinshiftV1.endpoint}/${URLS.COINSHIFT_V1.GET_ENCRYPTION_KEY_DATA}?owner=${walletAddress}&status=1&networkId=${networkId}`,
      })
      .catch();
    if (!v1SafesResponse?.data) {
      logger.error(`Unable to get encryption key data for wallet address ${walletAddress} and accountAddress ${safeAddress}`);
      throw new CustomError(
        RUNTIME_ERROR.code,
        RUNTIME_ERROR.status,
        `Unable to get encryption key data for wallet address ${walletAddress} and accountAddress ${safeAddress}`
      );
    }
    v1SafesResponse = v1SafesResponse?.data;
    for (const v1SafeItem of v1SafesResponse.safes) {
      if (v1SafeItem.safeAddress === safeAddress) {
        v1SafeData = v1SafeItem;
        break;
      }
    }
    if (Object.keys(v1SafeData).length === 0) {
      logger.error(`encryption key is not found for wallet address ${walletAddress} and accountAddress ${safeAddress}`);
      throw new CustomError(
        RUNTIME_ERROR.code,
        RUNTIME_ERROR.status,
        `encryption key is not found for wallet address ${walletAddress} and accountAddress ${safeAddress}`
      );
    }
    return v1SafeData;
  };

  const getV1Transactions = async ({ accountAddress, networkId, encryptionKey }) => {
    const response = await httpClient
      .get({
        url: `${config.coinshiftV1.endpoint}/${URLS.COINSHIFT_V1.TRANSACTIONS}?safeAddress=${accountAddress}&networkId=${networkId}&encryptionKey=${encryptionKey}`,
        headers: { username: config.coinshiftV1.username, password: config.coinshiftV1.password },
      })
      .catch();
    const v1Transactions = response?.data;
    if (!v1Transactions) {
      logger.error(`Unable to get transactions by ${accountAddress} and ${networkId}`);
      return [];
    }
    return v1Transactions;
  };

  const getV1Contacts = async ({ accountAddress, networkId, encryptionKey }) => {
    const response = await httpClient
      .get({
        url: `${config.coinshiftV1.endpoint}/${URLS.COINSHIFT_V1.CONTACTS}?safeAddress=${accountAddress}&networkId=${networkId}&encryptionKey=${encryptionKey}`,
        headers: { username: config.coinshiftV1.username, password: config.coinshiftV1.password },
      })
      .catch();
    const v1Contacts = response?.data;
    if (!v1Contacts) {
      logger.error(`Unable to get contacts by ${accountAddress} and ${networkId}`);
      return [];
    }
    return v1Contacts;
  };

  return { getV1Safes, getV1SafeData, getV1Transactions, getV1Contacts };
});
