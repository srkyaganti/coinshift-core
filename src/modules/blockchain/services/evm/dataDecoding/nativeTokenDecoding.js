const { define } = require('src/containerHelper');

module.exports = define('evmNativeTokenDecodingService', ({ constants: { TRANSACTION, evmNetworkIdNativeTokenAddresses } }) => {
  const isSupported = ({ value, contractAddress, networkId }) => evmNetworkIdNativeTokenAddresses[networkId] === contractAddress && Number(value) > 0;

  const decode = async ({ to, value, networkId }) => ({
    success: true,
    data: {
      type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
      to,
      amount: value,
      token: { address: evmNetworkIdNativeTokenAddresses[networkId], decimal: 18 },
      networkId,
    },
  });

  return { decode, isSupported };
});
