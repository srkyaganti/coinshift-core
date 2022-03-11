const { define } = require('src/containerHelper');

module.exports = define(
  'emvOperationEncodingTokenTransfer',
  ({
    web3: { web3 },
    abis: {
      evm: { erc20: erc20Abi },
    },
    constants: {
      nativeTokens,
      networkTypes: { EVM },
    },
    bignumber,
  }) => {
    const encode = async (operations) =>
      (Array.isArray(operations) ? operations : [operations]).map((operation) => {
        const {
          to,
          amount,
          token: { address: tokenAddress, decimals },
        } = operation;

        const transferAmount = bignumber.multiply(amount, decimals);

        if (tokenAddress === nativeTokens[EVM]) {
          return {
            operation: 0,
            data: '0x',
            to,
            value: bignumber.multiply(),
          };
        }
        const erc20Contract = new web3.eth.Contract(erc20Abi, tokenAddress);
        return {
          operation: 0,
          to: tokenAddress,
          value: 0,
          data: erc20Contract.methods.transfer(to, transferAmount).encodeABI(),
        };
      });

    return { encode };
  }
);
