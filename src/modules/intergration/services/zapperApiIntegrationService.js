const { define } = require('src/containerHelper');

module.exports = define('zapperApiIntegrationService', ({ config, logger, constants: { URLS, TRANSACTION }, httpClient }) => {
  const networkEnum = {
    '137': 'polygon',
  };
  const getTransactionHistory = async (accountAddress, networkId) => {
    const apiKey = config.apiKeys.zapper;
    const zapperNetwork = networkEnum[networkId];
    const url = `${URLS.ZAPPER.PAST_TRANSACTION_LIST_URL}?address=${accountAddress}&addresses[]=${accountAddress}&network=${zapperNetwork}&api_key=${apiKey}`;
    const axiosConfig = { url, params: {}, data: {}, headers: {} };
    const transactionHistory = await httpClient.get(axiosConfig);
    logger.info(`URL is ${url}`);
    const transactionTransformerList = [];
    if (transactionHistory.status === 200) {
      const transactionList = transactionHistory?.data?.data;
      for (const transactionData of transactionList) {
        const transactionObj = {
          accountId: '',
          origin: 'ZAPPER',
          transactionHash: transactionData.hash,
          executionPlatform: 'GNOSIS', // what will be execution platform
          direction: transactionData.direction,
          executionStatus: transactionData ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL : TRANSACTION.EXECUTION_STATUS.FAILED,
          transactionOperations: [],
        };
        for (const subTransaction of transactionData.subTransactions) {
          const operation = ['incoming', 'outgoing'].includes(subTransaction.type);
          if (operation) {
            transactionObj.transactionOperations.push({
              transactionId: '',
              type: TRANSACTION.OPERATIONS.TRANSER,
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
    return transactionTransformerList;
  };

  return {
    getTransactionHistory,
  };
});
