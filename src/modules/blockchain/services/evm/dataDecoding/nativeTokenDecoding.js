const { define } = require('src/containerHelper');

module.exports = define(
  'evmNativeTokenDecodingService',
  ({ evmCoreDecodingService, constants: { TRANSACTION, evmNetworkIdNativeTokenAddresses } }) => {
    const isSupported = ({ to, value, encodedData, networkId, from }) => {
      const res = evmNetworkIdNativeTokenAddresses[networkId].toLowerCase() === to.toLowerCase() && Number(value) > 0;
      return { result: res, info: null };
    };
    const decode = async ({ to, value, encodedData, networkId, from }) => {
      const isSupportedRes = isSupported({ to, value, encodedData, networkId, from });
      if (!isSupportedRes.result) {
        return null;
      }

      return {
        type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
        from,
        to,
        value: value ? `0x${Number(value).toString(16)}` : '0x0',
        token: { address: evmNetworkIdNativeTokenAddresses[networkId], decimal: 18 },
        networkId,
      };
    };

    return { decode, isSupported };
  }
);
