const { define } = require('src/containerHelper');

module.exports = define(
  'erc20Transfer',
  ({
    web3: { web3 },
    logger,
    abis: {
      evm: { erc20: erc20Abi },
    },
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
          token: { address: tokenAddress, decimal },
        } = operation;
        const { amount } = operation;
        if (tokenAddress === nativeTokens[EVM]) {
          return {
            operation: 0,
            data: '0x',
            to,
            value: bigNumber
              .multiply(amount, 10 ** decimal)
              .decimalPlaces(0)
              .toString(),
          };
        }
        const transferAmount = bigNumber.multiply(amount, 10 ** decimal);
        logger.info(`transferAmount :: ${transferAmount.toString()}`);
        const erc20Contract = new web3.eth.Contract(erc20Abi, tokenAddress);
        return { operation: 0, to: tokenAddress, value: 0, data: erc20Contract.methods.transfer(to, transferAmount.decimalPlaces(0)).encodeABI() };
      });

    return { encode };
  }
);
