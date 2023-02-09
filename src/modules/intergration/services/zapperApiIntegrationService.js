const { define } = require('src/containerHelper');
const uniq = require('lodash/uniq');

module.exports = define(
  'zapperApiIntegrationService',
  ({
    config,
    nativeTokenUtilService,
    web3,
    logger,
    date,
    coinGeckoApiIntegrationService,
    constants: { URLS, ZERO_ADDRESS, TRANSACTION, evmNetworkIdNativeTokenAddresses },
    httpClient,
    networkTokenDecimalAbiService,
    bigNumber,
    gnosisAssets,
    transactionUtilService,
    transactionRepository,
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

    const _getExecutedTimestamp = ({ transactionData, transactionHashReceiptMap, blockTimestampMap }) =>
      /* eslint-disable */
       transactionHashReceiptMap[transactionData.hash]?.blockNumber
        ? blockTimestampMap[transactionHashReceiptMap[transactionData.hash].blockNumber]
          ? date.timestampToDate(blockTimestampMap[transactionHashReceiptMap[transactionData.hash].blockNumber])
          : transactionData.timeStamp
          ? date.timestampToDate(transactionData.timeStamp)
          : undefined
        : transactionData.timeStamp
        ? date.timestampToDate(transactionData.timeStamp)
        : undefined
      /* eslint-enable */
    ;

    const _getExecutionStatus = ({ transactionHashReceiptMap, transactionData, accountAddress }) => {
      let executionStatus;
      if (transactionHashReceiptMap[transactionData.hash]) {
        // setting status using transaction receipt status
        executionStatus = !!transactionHashReceiptMap[transactionData.hash]?.status
          ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL
          : TRANSACTION.EXECUTION_STATUS.FAILED;

        const logsMatchingAccount = (transactionHashReceiptMap[transactionData.hash]?.logs ?? []).filter(
          ({ address }) => address.toLowerCase() === accountAddress.toLowerCase()
        );

        // setting status using transaction receipt logs
        if (logsMatchingAccount.find(({ topics }) => topics[0] === '0x23428b18acfb3ea64b08dc0c1d296ea9c09702c09083ca5272e64d115b687d23')) {
          executionStatus = TRANSACTION.EXECUTION_STATUS.FAILED;
        }

        // setting status using transaction receipt logs
        if (logsMatchingAccount.find(({ topics }) => topics[0] === '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e')) {
          executionStatus = TRANSACTION.EXECUTION_STATUS.SUCCESSFUL;
        }
      } else {
        // transaction receipt is not found, so using the execution status from zapper response
        executionStatus = !!transactionData?.txSuccessful ? TRANSACTION.EXECUTION_STATUS.SUCCESSFUL : TRANSACTION.EXECUTION_STATUS.FAILED;
      }

      return executionStatus;
    };

    const getTransactionHistory = async (accountAddress, networkId, networkTokens, accountId) => {
      // check if networkId is number or parse it
      networkId = typeof networkId === 'number' ? networkId : parseInt(networkId, 10);

      const apiKey = config.apiKeys.zapper;
      const zapperNetwork = networkEnum[networkId];
      const transactionTransformerList = [];
      const tokenAddresses = [];

      if (!zapperNetwork) {
        logger.warn(`Pulling past transaction for network ${networkId} is not allowed`);
        return { transactionTransformerList, tokenAddresses };
      }

      const url = `${URLS.ZAPPER.PAST_TRANSACTION_LIST_URL}?address=${accountAddress}&addresses[]=${accountAddress}&network=${zapperNetwork}&api_key=${apiKey}`;
      const axiosConfig = { url, options: { timeout: 60000 } };
      const transactionHistory = await httpClient.get(axiosConfig).catch(() => ({ transactionTransformerList, tokenAddresses }));

      if (transactionHistory.status !== 200) {
        return { transactionTransformerList, tokenAddresses };
      }

      const transactionList = transactionHistory?.data?.data;
      const transactionHashes = transactionList.map((e) => e.hash).filter((e) => typeof e === 'string' && e.length > 0);

      // TODO: remove all transactions that are already saved
      const alreadySavedTransactions = await transactionRepository.findAllBy(['transactionHash'], { transactionHash: transactionHashes, accountId });

      const alreadySavedTransactionHashes = alreadySavedTransactions
        .map((transaction) => transaction.get({ plain: true }))
        .map(({ transactionHash }) => transactionHash);

      const transactionHashesToSave = transactionHashes.filter((transactionHash) => !alreadySavedTransactionHashes.includes(transactionHash));

      const transactionsToSave = transactionList.filter((transaction) => transactionHashesToSave.includes(transaction.hash));

      const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const gnosisContract = new web3Instance.eth.Contract(gnosisAssets.latest.gnosisSafeL2.abi, accountAddress);

      const tokens = new Set(transactionsToSave.map(({ subTransactions }) => subTransactions.map(({ address }) => address.toLowerCase())).flat(1));
      const tokenDecimalsMap = await networkTokenDecimalAbiService.getNetworkTokenDecimals(networkId, tokens);

      const transactionHashReceiptMap = {};

      const transactionReceipts = await web3.fetchTransactionReceipts(
        transactionHashesToSave.map((transactionHash) => ({ transactionHash, networkId }))
      );

      const blockNumbers = uniq(transactionReceipts.filter(({ success }) => !!success).map(({ receipt }) => receipt.blockNumber));
      const blocks = await web3.fetchBlocks(blockNumbers, networkId);

      const blockTimestampMap = {};
      blocks
        .filter(({ success }) => success)
        .map(({ block }) => block)
        .forEach((block) => {
          blockTimestampMap[block.number] = block.timestamp;
        });

      transactionReceipts
        .filter(({ success }) => !!success)
        .forEach(({ transactionHash, receipt }) => {
          const addressValuesMap = {};

          receipt.logs.forEach((log) => {
            const logAddress = log.address.toLowerCase();
            if (tokens.has(logAddress) && tokenDecimalsMap[logAddress] && log.data.length === 66) {
              const value = bigNumber.toFixed(bigNumber.wrap(log.data).div(bigNumber.pow(10, tokenDecimalsMap[logAddress])));

              let receiver;

              let tokenBurnt = false;

              if (log.topics && log.topics.length !== 0) {
                const topic = log.topics[log.topics.length - 1];
                receiver = `0x${topic.substring(topic.length - 40)}`;
              }

              if (receiver) {
                if (receiver === ZERO_ADDRESS) {
                  tokenBurnt = true;
                } else if (addressValuesMap[logAddress]) {
                  if (addressValuesMap[logAddress][value]) {
                    addressValuesMap[logAddress][value].push(receiver);
                  } else {
                    addressValuesMap[logAddress][value] = [receiver];
                  }
                } else {
                  addressValuesMap[logAddress] = {
                    [value]: [receiver],
                  };
                }
              }

              if (tokenBurnt) {
                if (addressValuesMap[logAddress]) {
                  if (addressValuesMap[logAddress][value]) {
                    addressValuesMap[logAddress][value].push(ZERO_ADDRESS);
                  } else {
                    addressValuesMap[logAddress][value] = [ZERO_ADDRESS];
                  }
                } else {
                  addressValuesMap[logAddress] = {
                    [value]: [ZERO_ADDRESS],
                  };
                }
              }
            }
          });

          receipt.addressValuesMap = addressValuesMap;
          transactionHashReceiptMap[transactionHash] = receipt;
        });

      for (const transactionData of transactionsToSave) {
        const { gas } = transactionData;
        if (
          !!transactionData.hash &&
          (transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.SEND ||
            transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.RECEIVE ||
            transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.EXCHANGE)
        ) {
          const executedAt = _getExecutedTimestamp({ transactionData, transactionHashReceiptMap, blockTimestampMap });

          const executionStatus = _getExecutionStatus({ transactionData, transactionHashReceiptMap, accountAddress });

          // NOTE: this object is specific to gnosis, we will have to refactor if we start support non smart-contract wallets
          const transactionObj = {
            origin: 'ZAPPER',
            transactionHash: transactionData.hash,
            executionPlatform: 'GNOSIS',
            direction: transactionData.direction.toUpperCase(),
            executionStatus,
            transactionOperations: [],
            transactionFee: gas,
            transactionType: transactionData.direction.toUpperCase(),
            createdBy: null,
            input: transactionData.input,
            createdAt: executedAt,
            submittedAt: executedAt,
            executedAt,
          };

          if (transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.SEND || transactionData.name.toUpperCase() === TRANSACTION.ZAPPER.EXCHANGE) {
            const blockNumber = transactionHashReceiptMap[transactionData.hash]?.blockNumber;
            if (blockNumber) {
              const nonce = await gnosisContract.methods.nonce().call({}, blockNumber - 1);
              transactionObj.metadata = {
                input: {
                  APPROVE: {
                    nonce,
                  },
                },
              };
            }
          }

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
                const transactionExistsInDb = await transactionUtilService.transactionExistsByHashAccountId(transactionData.hash, accountId);
                if (!transactionExistsInDb) {
                  fiatConversionRate = await coinGeckoApiIntegrationService
                    .getHistoricChangesLinearly({
                      sourceId: tokenInfo?.sourceId,
                      historicDate: transactionData.timeStamp,
                      tokenAddress: subTransaction.address === ZERO_ADDRESS ? tokenInfo.nativeTokenPriceTokenAddress : subTransaction.address,
                    })
                    .catch(() => 0);
                }
              } else {
                logger.warn(
                  `coingecko source id not found for sourceId ${tokenInfo?.sourceId} and token address ${subTransaction.address} for timestamp ${transactionData.timeStamp}`
                );
              }
              tokenAddresses.push(subTransaction.address);
              const operationTransferType = operationTransferTypeEnum[subTransaction.type];

              let toAddress;
              switch (operationTransferType) {
                case TRANSACTION.OPERATIONS.ERC20_INCOMING: {
                  toAddress = accountAddress;
                  break;
                }
                case TRANSACTION.OPERATIONS.ERC20_OUTGOING: {
                  const transactionHash = transactionData.hash;
                  const receivers =
                    transactionHashReceiptMap[transactionHash]?.addressValuesMap[subTransaction.address.toLowerCase()]?.[subTransaction.amount] ?? [];
                  toAddress = receivers.length > 0 ? receivers.shift() : '';
                  break;
                }
                default: {
                  logger.warn(`unknown subTransaction.type: ${subTransaction.type}`);
                  break;
                }
              }

              const address =
                (networkId === 137 && subTransaction.address) === ZERO_ADDRESS ? evmNetworkIdNativeTokenAddresses[networkId] : subTransaction.address;

              const operationDetails = {
                type: operationTransferType,
                details: {
                  to: toAddress,
                  amount: subTransaction.amount,
                  fiatConversion: fiatConversionRate,
                  fiatBalance: fiatConversionRate * subTransaction.amount,
                  token: {
                    symbol: tokenInfo?.symbol ?? config.networks[networkId].token.defaultSymbol,
                    logoUrl: tokenInfo?.logoUrl ?? config.networks[networkId].token.defaultLogo,
                    address,
                    networkId,
                  },
                },
              };

              transactionObj.transactionOperations.push(operationDetails);
            }
          }
          transactionTransformerList.push(transactionObj);
        }
      }

      return { transactionTransformerList, tokenAddresses };
    };

    return {
      getTransactionHistory,
    };
  }
);
