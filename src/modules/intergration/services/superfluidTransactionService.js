const { define } = require('src/containerHelper');
const { gql } = require('graphql-request');

module.exports = define(
  'superfluidTransactionService',
  ({
    logger,
    date,
    graphqlClient,
    config,
    constants: {
      STREAM_PAYOUT,
      TRANSACTION,
      URLS: {
        SUPERFLUID: { NETWORKS },
      },
    },
  }) => {
    const networkEnum = {
      137: 'polygon',
      4: 'rinkeyby',
    };

    const _getHistoryQuery = ({ accountAddress }) => gql`query MyQuery {
        streams(
          where: { sender: "${accountAddress}"}
          orderBy:updatedAtTimestamp
          orderDirection:desc
        ) {
          id
          flowUpdatedEvents(orderBy:timestamp, orderDirection: desc) {
            transactionHash
            logIndex
            receiver
            token
            name
            oldFlowRate
            flowRate
            timestamp
            blockNumber
            deposit
            totalAmountStreamedUntilTimestamp
            type
          }
        }
      }
    `;

    const getUniqueMapOfReceiverToken = ({ uniqueStreamMap, streams: sortedStreams, networkId, superTokens }) => {
      const operationEnum = {
        0: TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
        1: TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
        2: TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
      };
      const flowTypeEnum = {
        0: STREAM_PAYOUT.TYPE.SUPER_TOKEN_OUTGOING_STREAM,
        1: STREAM_PAYOUT.TYPE.SUPER_TOKEN_UPDATE_STREAM,
        2: STREAM_PAYOUT.TYPE.SUPER_TOKEN_STOP_STREAM,
      };
      for (const { flowUpdatedEvents } of sortedStreams) {
        for (const stream of flowUpdatedEvents) {
          let superTokenInfo = superTokens.has(stream.token);
          const uniqueKey = `${stream.receiver}-${stream.token}`;
          if (!uniqueStreamMap.has(uniqueKey) && superTokenInfo) {
            superTokenInfo = superTokens.get(stream.token);
            const amount = (stream.flowRate / 10 ** 18) * STREAM_PAYOUT.TOPUP.DURATION;
            const transactionObj = {
              origin: TRANSACTION.ORIGIN.SUPERFLUID,
              transactionHash: stream.transactionHash,
              executionPlatform: 'GNOSIS',
              direction: TRANSACTION.DIRECTION.OUTGOING,
              executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
              transactionFee: '', // add transaction fee
              createdAt: date.timestampToDate(parseInt(stream.timestamp, 10)),
              transactionType: TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
              createdBy: null,
              executedAt: date.timestampToDate(parseInt(stream.timestamp, 10)),
              transactionOperations: [
                {
                  type: operationEnum[stream.type],
                  details: {
                    to: stream.receiver,
                    amount,
                    flowRate: stream.flowRate,
                    flowType: flowTypeEnum[stream.type],
                    interval: 'week',
                    token: {
                      symbol: superTokenInfo?.network_token?.symbol ?? config.networks[networkId].token.defaultSymbol,
                      logoUrl: superTokenInfo?.network_token?.logoUrl ?? config.networks[networkId].token.defaultLogo,
                      decimal: superTokenInfo?.network_token?.decimal,
                      address: superTokenInfo?.network_token?.address,
                    },
                    superToken: {
                      symbol: superTokenInfo.symbol,
                      address: stream.token,
                      decimal: superTokenInfo.decimal,
                      logoUrl: superTokenInfo?.network_token?.logoUrl ?? config.networks[networkId].token.defaultLogo,
                    },
                    metaInfo: {
                      amount,
                      denomination: 'TOKEN',
                      version: 'V1',
                      prevState: {
                        flowRate: stream.oldFlowRate,
                        amount: (stream.oldFlowRate / 10 ** 18) * STREAM_PAYOUT.TOPUP.DURATION,
                        interval: 'week',
                        tokenAddress: superTokenInfo.network_token.address,
                        to: stream.receiver,
                      },
                    },
                  },
                  stream_payout: {
                    receiver: stream.receiver,
                    tokenAddress: superTokenInfo?.network_token?.address,
                    streamedAmount: stream.totalAmountStreamedUntilTimestamp / 10 ** 18,
                    currentStreamedAmount: 0,
                    startStreamTimeStamp: date.timestampToDate(parseInt(stream.timestamp, 10)),
                    isActive: stream.type !== 2,
                  },
                },
              ],
            };
            uniqueStreamMap.set(uniqueKey, transactionObj);
          }
        }
      }
      return uniqueStreamMap;
    };

    const getTransactionHistory = async (accountAddress, networkId, superTokens) => {
      const superfluidNetwork = networkEnum[networkId];
      const transactionTransformerList = [];

      if (!superfluidNetwork) {
        logger.warn(`Pulling superfluid past transaction for network ${networkId} is not allowed`);
        return { transactionTransformerList };
      }
      const endpoint = NETWORKS[networkId];
      const uniqueStreamMap = new Map();
      const response = await graphqlClient.get({ endpoint, query: _getHistoryQuery({ accountAddress: accountAddress.toLowerCase() }) }).catch();
      if (response?.streams) {
        const activeStreamsTransactionObj = await getUniqueMapOfReceiverToken({
          uniqueStreamMap,
          streams: response.streams,
          networkId,
          superTokens,
        });
        const activeStreamArr = [];
        for (const activeStream of activeStreamsTransactionObj.values()) {
          activeStreamArr.push(activeStream);
        }
        return { transactionTransformerList: activeStreamArr };
      }
      return { transactionTransformerList: [] };
    };

    return { getTransactionHistory };
  }
);
