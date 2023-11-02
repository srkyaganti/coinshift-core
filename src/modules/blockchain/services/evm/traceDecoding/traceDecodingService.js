const { define } = require('src/containerHelper');

module.exports = define(
  'traceDecodingService',
  ({ config, bigNumber, constants, httpClient, nativeTokenUtilService, web3, coinGeckoApiIntegrationService }) => {
    const BIGNUMBER_ZERO = bigNumber.wrap(0);

    const getTokenPrice = async ({ tokenId, blockTimestamp }) =>
      coinGeckoApiIntegrationService.getHistoricPrice({
        sourceId: tokenId,
        timestampInMs: blockTimestamp,
      });

    const getOutgoingEthTransferOperations = ({ networkId, address, trace, depth = 0, breadth = 0 }) => {
      const value = bigNumber.wrap(trace?.value ?? '0x0');
      const result = [];
      if (web3.toCheckSum(trace.from) === address && bigNumber.isGreaterThan(value, BIGNUMBER_ZERO)) {
        const nativeToken = nativeTokenUtilService.getNativeTokenInfo(networkId);
        const transactionOperationId = `${constants.TRANSACTION.OPERATION_SOURCES.TRACE}#${depth.toString(10).padStart(4, '0')}#${breadth
          .toString(10)
          .padStart(4, '0')}`;

        result.push({
          type: constants.TRANSACTION.OPERATIONS.ERC20_OUTGOING,
          transactionOperationId,
          details: {
            to: trace.to,
            token: {
              name: nativeToken.name,
              symbol: nativeToken.symbol,
              address: nativeToken.address,
              logoUrl: nativeToken.logoUrl,
              decimals: nativeToken.decimal,
              networkId,
            },
            amount: bigNumber.div(value, bigNumber.pow(10, 18)), // bigNumber
          },
        });
      }
      if ((trace?.calls ?? []).length > 0) {
        const innerTransfers = trace.calls
          .map((call, index) =>
            getOutgoingEthTransferOperations({
              networkId,
              address,
              trace: call,
              depth: depth + 1,
              breadth: index,
            })
          )
          .flat();
        result.push(...innerTransfers);
      }
      return result;
    };

    const getTransactionOperations = async ({ networkId, address, transactionReceipt, blockTimestamp }) => {
      address = web3.toCheckSum(address);

      const response = await httpClient.post({
        url: config.networks[networkId].networkRpcUrl,
        data: {
          method: 'debug_traceTransaction',
          params: [transactionReceipt.transactionHash, { tracer: 'callTracer' }],
          id: 1,
          jsonrpc: '2.0',
        },
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      });

      if (response.status !== 200) {
        throw new Error(`Failed to fetch transaction trace for transaction ${transactionReceipt.transactionHash} on network ${networkId}`);
      }

      const operations = getOutgoingEthTransferOperations({
        networkId,
        address,
        trace: response.data.result,
      });

      const nativeToken = nativeTokenUtilService.getNativeTokenInfo(networkId);
      const fiatPrice = bigNumber.wrap(await getTokenPrice({ tokenId: nativeToken.priceSourceId, blockTimestamp }));

      // enrich operations with fiat price
      operations.forEach((op) => {
        const { amount } = op.details;
        op.details.fiatConversion = fiatPrice.toString();
        op.details.fiatBalance = amount.times(fiatPrice).toString();
        op.details.amount = amount.toString();
      });

      return operations;
    };

    return { getTransactionOperations };
  }
);
