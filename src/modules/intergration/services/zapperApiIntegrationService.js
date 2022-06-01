const { define } = require('src/containerHelper');

module.exports = define(
  'zapperApiIntegrationService',
  ({
    config,
    nativeTokenUtilService,
    web3,
    logger,
    date,
    coinGeckoApiIntegrationService,
    constants: { URLS, ZERO_ADDRESS, TRANSACTION },
    httpClient,
  }) => {
    const networkEnum = {
      137: 'polygon',
      1: 'ethereum',
      10: 'optimism',
      56: 'binance-smart-chain',
      43114: 'avalanche',
      42161: 'arbitrum',
      // 100: 'gnosis',
    };
    const operationTransferTypeEnum = {
      incoming: TRANSACTION.OPERATIONS.ERC20_INCOMING,
      outgoing: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
    };

    const getTransactionHistory = async (accountAddress, networkId, networkTokens) => {
      const apiKey = config.apiKeys.zapper;
      const zapperNetwork = networkEnum[networkId];
      const [transactionTransformerList, tokenAddresses] = [[], []];
      if (zapperNetwork) {
        const url = `${URLS.ZAPPER.PAST_TRANSACTION_LIST_URL}?address=${accountAddress}&addresses[]=${accountAddress}&network=${zapperNetwork}&api_key=${apiKey}`;
        const axiosConfig = { url, params: {}, data: {}, headers: {}, options: { timeout: 60000 } };
        const transactionHistory = await httpClient.get(axiosConfig);
        if (transactionHistory.status === 200) {
          const transactionList = transactionHistory?.data?.data;
          for (const transactionData of transactionList) {
            const { gas } = transactionData;
            if (
              !!transactionData.hash &&
              (transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.SEND ||
                transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.RECEIVE ||
                transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.EXCHANGE)
            ) {
              const transactionObj = {
                origin: 'ZAPPER',
                transactionHash: transactionData.hash,
                executionPlatform: 'GNOSIS', // what will be execution platform
                direction: transactionData.direction.toUpperCase(), // values are incoming/outgoing/exchange
                executionStatus: transactionData ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL : TRANSACTION.EXECUTION_STATUS.FAILED,
                transactionOperations: [],
                transactionFee: gas,
                createdAt: date.timestampToDate(transactionData.timeStamp),
                transactionType: transactionData.direction.toUpperCase(),
                createdBy: null,
                input: transactionData.input,
                // createdAt: Date.now(),
              };
              for (const subTransaction of transactionData.subTransactions) {
                const operation = ['incoming', 'outgoing'].includes(subTransaction.type);
                subTransaction.address = web3.toCheckSum(subTransaction.address);
                if (operation) {
                  // get symbol,logo
                  let tokenInfo;
                  if (subTransaction.address === ZERO_ADDRESS) {
                    tokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
                  } else {
                    tokenInfo = networkTokens[subTransaction.address];
                  }
                  // get token price
                  let fiatConversionRate = 0;
                  if (tokenInfo?.sourceId) {
                    fiatConversionRate = await coinGeckoApiIntegrationService
                      .getHistoricChangesLinearly({
                        sourceId: tokenInfo?.sourceId,
                        historicDate: transactionData.timeStamp,
                        tokenAddress: subTransaction.address === ZERO_ADDRESS ? tokenInfo.nativeTokenPriceTokenAddress : subTransaction.address,
                      })
                      .catch((err) => {
                        logger.error(err);
                        return 0;
                      });
                  } else {
                    logger.warn(
                      `coingecko source id not found for sourceId ${tokenInfo?.sourceId} and token address ${subTransaction.address} for timestamp ${transactionData.timeStamp}`
                    );
                  }
                  tokenAddresses.push(subTransaction.address);
                  const operationTransferType = operationTransferTypeEnum[subTransaction.type];
                  const operationDetails = {
                    type: operationTransferType,
                    details: {
                      to: '',
                      amount: subTransaction.amount,
                      fiatConversion: fiatConversionRate,
                      fiatBalance: fiatConversionRate * subTransaction.amount,
                      token: {
                        symbol: tokenInfo?.symbol ?? config.networks[networkId].token.defaultSymbol,
                        logoUrl: tokenInfo?.logoUrl ?? config.networks[networkId].token.defaultLogo,
                        address: subTransaction.address,
                      },
                    },
                  };
                  transactionObj.transactionOperations.push(operationDetails);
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
