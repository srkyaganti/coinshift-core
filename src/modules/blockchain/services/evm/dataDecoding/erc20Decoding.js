const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmErc20DecodingService',
  ({
    networkTokenService,
    networkContractAbiService,
    web3,
    evmCoreDecodingService,
    abis: {
      evm: { erc20: erc20Abi },
    },
    constants: { TRANSACTION },
  }) => {
    const isSupported = async ({ to, networkId }) => {
      const erc20Token = await networkTokenService.findBy(['address', 'name', 'symbol', 'decimal', 'logoUrl'], { address: to, networkId });
      return { result: !!erc20Token, info: erc20Token };
    };

    const buildMetaInfo = ({ to, value, encodedData, networkId, from }, { name, params }, erc20Token) => {
      const { decimal } = erc20Token;
      switch (name) {
        case 'transfer': {
          return {
            type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
            contractName: erc20Token.name,
            to: params[0].value,
            amount: Number(params[1].value) / 10 ** decimal,
            token: erc20Token,
          };
        }
        case 'transferFrom':
          return {
            type: TRANSACTION.OPERATIONS.ERC20_OUTGOING_DELEGATE,
            contractName: erc20Token.name,
            from: params[0].value,
            to: params[1].value,
            amount: Number(params[2].value) / 10 ** decimal,
            token: erc20Token,
          };
        case 'approve':
          return {
            type: TRANSACTION.OPERATIONS.ERC20_APPROVE,
            contractName: erc20Token.name,
            spender: params[0].value,
            amount: Number(params[1].value) / 10 ** decimal,
            token: erc20Token,
          };
        default:
          return {
            type: name,
            contractName: erc20Token.name,
            token: erc20Token,
          };
      }
    };


    const decode = async ({ to, value, encodedData, networkId, from }) => {
      const isSupportedRes = await isSupported({ to, value, encodedData, networkId, from });
      if (!isSupportedRes.result) {
        return null;
      }

      const erc20Token = isSupportedRes.info;

      abiDecoder.addABI(erc20Abi);
      let decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        const proxyDecodeResult = await evmCoreDecodingService.tryDecodeProxy({ to, encodedData, networkId });
        decodedData = proxyDecodeResult.decodedData;
      }

      const erc20TokenObj = erc20Token.get({ plain: true });
      const { name, params } = decodedData;
      const metaInfo = buildMetaInfo({ to, value, encodedData, networkId, from }, { name, params }, erc20TokenObj);
      const response = evmCoreDecodingService.responseBuilder({ to, value, encodedData, networkId, from }, decodedData, metaInfo, null);
      return response;
    };

    return { decode, isSupported };
  }
);
