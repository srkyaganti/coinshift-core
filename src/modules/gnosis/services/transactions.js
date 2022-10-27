const { define } = require('src/containerHelper');

module.exports = define('gnosisApiTransactionsServiceTemp', ({ logger, constants: { gnosisApis }, httpClient }) => {
  const DEFAULT_LIMIT = 1;
  const DEFAULT_OFFSET = 0;

  const getTransactions = async ({ requests }) => {
    requests = Array.isArray(requests) ? requests : [requests];

    const promises = requests.map(async ({ safeAddress, networkId, limit = DEFAULT_LIMIT, offset = DEFAULT_OFFSET, next }) => {
      try {
        logger;
        if (next) {
          const response = await httpClient.get({ next });
          return { success: true, safeAddress, networkId, status: response.status, data: response.data, limit, offset };
        }

        const url = `${gnosisApis[parseInt(networkId, 10)]}/safes/${safeAddress}/all-transactions`;
        const data = {
          limit,
          offset,
          queued: true,
          trusted: true,
        };
        const response = await httpClient.get({ url, data });
        return { success: true, safeAddress, networkId, status: response.status, data: response.data, limit, offset };
      } catch (error) {
        logger.error(`gnosis get all tansactions failed for safeAddress: ${safeAddress} on networkId: ${networkId}`, error);
        return { success: false, error, safeAddress, networkId, limit, offset };
      }
    });

    return Promise.all(promises);
  };

  const getAllTransactions = async ({ requests }) => {
    requests = Array.isArray(requests) ? requests : [requests];

    const responses = [];

    while (true) {
      if (requests.length === 0) {
        break;
      }

      const transactions = await getTransactions({ requests });
      responses.push(...transactions);

      requests = transactions.filter(({ success }) => success).filter(({ data: { next } }) => next !== null);
    }

    return responses;
  };

  return {
    getAllTransactions,
  };
});
