const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmErc20DecodingService',
  ({
    networkTokenService,
    abis: {
      evm: { erc20: erc20Abi },
    },
    constants: { TRANSACTION },
  }) => {
    const isSupported = async ({ contractAddress, networkId }) => {
      const erc20Token = await networkTokenService.findBy(['decimal'], { address: contractAddress, networkId });
      return !!erc20Token;
    };

    const decode = async ({ encodedData, contractAddress, networkId }) => {
      const erc20Token = await networkTokenService.findBy(['decimal'], { address: contractAddress, networkId });

      if (!erc20Token) {
        return { success: false };
      }

      const { decimal } = erc20Token.get({ plain: true });

      abiDecoder.addABI(erc20Abi);
      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        return { success: false };
      }

      const { name, params } = decodedData;
      switch (name) {
        case 'transfer':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
              to: params[0].value,
              amount: Number(params[1].value) / 10 ** decimal,
              token: { address: contractAddress, decimal },
              networkId,
            },
          };
        case 'transferFrom':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.ERC20_OUTGOING_DELEGATE,
              from: params[0].value,
              to: params[1].value,
              amount: Number(params[2].value) / 10 ** decimal,
              token: { address: contractAddress, decimal },
              networkId,
            },
          };
        case 'approve':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.ERC20_APPROVE,
              spender: params[1].value,
              amount: Number(params[2].value) / 10 ** decimal,
              token: { address: contractAddress, decimal },
              networkId,
            },
          };
        default:
          return { success: false };
      }
    };

    return { decode, isSupported };
  }
);
