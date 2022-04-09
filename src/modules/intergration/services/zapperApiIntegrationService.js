const { define } = require('src/containerHelper');

module.exports = define(
  'zapperApiIntegrationService',
  ({
    config,
    nativeTokenUtilService,
    logger,
    bigNumber,
    web3,
    networkTokenService,
    tokenPricesService,
    constants: { URLS, ZERO_ADDRESS, TRANSACTION },
    httpClient,
  }) => {
    const networkEnum = { 137: 'polygon', 1: 'ethereum' };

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
            let { gas, gasPrice } = transactionData;
            gasPrice = bigNumber.wrap(gasPrice);
            gas = bigNumber.wrap(gas);
            const transactionFees = web3.web3.utils.fromWei(gasPrice.mul(gas), 'ether');
            const transactionFeesNumber = bigNumber.wrap(transactionFees).toFixed();

            if (transactionData.name.toUpperCase() === 'SEND' || transactionData.name.toUpperCase() === 'RECEIVE') {
              const transactionObj = {
                origin: 'ZAPPER',
                transactionHash: transactionData.hash,
                executionPlatform: 'GNOSIS', // what will be execution platform
                direction: transactionData.direction.toUpperCase(), // values are incoming/outgoing
                executionStatus: transactionData ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL : TRANSACTION.EXECUTION_STATUS.FAILED,
                transactionOperations: [],
                transactionFee: transactionFeesNumber,
              };
              for (const subTransaction of transactionData.subTransactions) {
                const operation = ['incoming', 'outgoing'].includes(subTransaction.type);
                if (operation) {
                  // get symbol,logo
                  let tokenInfo;
                  if (subTransaction.address === ZERO_ADDRESS) {
                    tokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
                  } else {
                    tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(networkId, subTransaction.address);
                  }
                  // get token price
                  const fiatConversionRate = await tokenPricesService.getPricesByNetworkIdTokenAddress({
                    networkId,
                    tokenAddress: subTransaction.address,
                  });
                  tokenAddresses.push(subTransaction.address);
                  transactionObj.transactionOperations.push({
                    type: TRANSACTION.OPERATIONS.TRANSFER,
                    details: {
                      amount: subTransaction.amount,
                      fiatConversion: fiatConversionRate,
                      fiatBalance: fiatConversionRate * subTransaction.amount,
                      token: { symbol: tokenInfo?.symbol ?? '', logoUrl: tokenInfo?.logoUrl ?? '', address: subTransaction.address },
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
  }
);
