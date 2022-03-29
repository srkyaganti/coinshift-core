const { define } = require('src/containerHelper');

module.exports = define('zapperApiIntegrationService', ({ config, logger, constants: { URLS, TRANSACTION }, httpClient }) => {
  const networkEnum = {
    137: 'polygon',
    1: 'ethereum',
  };
  const getTransactionHistory = async (accountAddress, networkId) => {
    const apiKey = config.apiKeys.zapper;
    const zapperNetwork = networkEnum[networkId];
    const [transactionTransformerList, tokenAddresses] = [[], []];
    if (zapperNetwork) {
      const url = `${URLS.ZAPPER.PAST_TRANSACTION_LIST_URL}?address=${accountAddress}&addresses[]=${accountAddress}&network=${zapperNetwork}&api_key=${apiKey}`;
      const axiosConfig = { url, params: {}, data: {}, headers: {} };
      const transactionHistory = await httpClient.get(axiosConfig);
      logger.info(`URL is ${url}`);
      if (transactionHistory.status === 200) {
        const transactionList = transactionHistory?.data?.data;
        for (const transactionData of transactionList) {
          if (transactionData.name.toUpperCase() === 'SEND' || transactionData.name.toUpperCase() === 'RECEIVE') {
            const transactionObj = {
              origin: 'ZAPPER',
              transactionHash: transactionData.hash,
              executionPlatform: 'GNOSIS', // what will be execution platform
              direction: transactionData.direction.toUpperCase(), // values are incoming/outgoing
              executionStatus: transactionData ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL : TRANSACTION.EXECUTION_STATUS.FAILED,
              transactionOperations: [],
            };
            for (const subTransaction of transactionData.subTransactions) {
              const operation = ['incoming', 'outgoing'].includes(subTransaction.type);
              if (operation) {
                tokenAddresses.push(subTransaction.address);
                transactionObj.transactionOperations.push({
                  type: TRANSACTION.OPERATIONS.TRANSFER,
                  details: {
                    amount: subTransaction.amount,
                    token: { address: subTransaction.address },
                  },
                });
              }
            }
            transactionTransformerList.push(transactionObj);
          }
        }
      }
    } else {
      logger.warn(`Pulling past transaction for network ${networkId} is not allowed`);
    }
    return { transactionTransformerList, tokenAddresses };
  };

  return {
    getTransactionHistory,
  };
});
