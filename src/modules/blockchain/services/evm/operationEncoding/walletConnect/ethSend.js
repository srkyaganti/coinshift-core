const { define } = require('src/containerHelper');

module.exports = define('evmOperationEncodingWalletConnectEthSend', ({ bigNumber }) => {
  const encode = async (operation) => {
    const { rawData, to, from, value } = operation;
    return { operation: 0, to, from, value: bigNumber.wrap(value).toString(), data: rawData };
  };

  return { encode };
});
