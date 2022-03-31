const { define } = require('src/containerHelper');

module.exports = define(
  'emvOperationEncodingTokenRejectTransfer',
  ({
    constants: {
      nativeTokens,
      networkTypes: { EVM },
    },
    bigNumber,
  }) => {
    const encode = async (operations) =>
      (Array.isArray(operations) ? operations : [operations]).map((operation) => {
        const {
          to,
          amount,
          token: { address: tokenAddress, decimal },
        } = operation;
        if (tokenAddress === nativeTokens[EVM]) {
          return { operation: 0, data: '0x', to, value: bigNumber.multiply(amount, 10 ** decimal) };
        }
        return { operation: 0, to: tokenAddress, value: 0, data: '0x' };
      });

    return { encode };
  }
);
