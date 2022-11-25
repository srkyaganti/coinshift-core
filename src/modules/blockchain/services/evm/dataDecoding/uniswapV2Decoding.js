const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmUniswapV2DecodingService',
  ({
    abis: {
      evm: {
        uniswap: {
          v2: { router02: uniswapV2Router02Abi },
        },
      },
    },
    constants: { TRANSACTION },
    evmCoreDecodingService,
  }) => {
    const platforms = {
      UNISWAP_V2: {
        name: 'Uniswap V2',
        icons: ['https://assets.coingecko.com/coins/images/12504/large/uniswap-uni.png?1600306604'],
        url: 'https://uniswap.org/',
      },
      SUSHI_SWAP: {
        name: 'SushiSwap',
        icons: ['https://assets.coingecko.com/coins/images/12271/large/512x512_Logo_no_chop.png?1606986688'],
        url: 'https://sushi.com/',
      },
    };

    const networkIdPlatforms = {
      1: {
        '0xf164fc0ec4e93095b804a4795bbe1e041497b92a': {
          contractName: 'Uniswap V2: Router',
          platform: 'UNISWAP_V2',
        },
        '0x7a250d5630b4cf539739df2c5dacb4c659f2488d': {
          contractName: 'Uniswap V2: Router 2',
          platform: 'UNISWAP_V2',
        },
        '0xd9e1ce17f2641f24ae83637ab66a2cca9c378b9f': {
          contractName: 'SushiSwap: Router',
          platform: 'SUSHI_SWAP',
        },
      },
      4: {},
      56: {},
      43114: {},
      42161: {},
      100: {},
      10: {},
      137: {},
    };

    const isSupported = ({ to, networkId }) => ({ result: !!networkIdPlatforms?.[networkId]?.[to.toLowerCase()], info: null });

    const buildMetaInfo = ({ to, value, encodedData, networkId, from }, { name, params }, platformData) => {
      // TODO: implement other methods
      switch (name) {
        case 'swapExactTokensForTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: params[0].value,
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[1].value,
            deadline: Number(params[4].value),
            recipient: params[3].value,
          };
        case 'swapTokensForExactTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: null,
            amountInMaximum: params[1].value,
            amountOut: params[0].value,
            amountOutMinimum: null,
            deadline: Number(params[4].value),
            recipient: params[3].value,
          };
        case 'swapExactETHForTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[1].value,
            amountIn: value,
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[0].value,
            deadline: Number(params[3].value),
            recipient: params[2].value,
          };
        case 'swapTokensForExactETH':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: null,
            amountInMaximum: params[1].value,
            amountOut: params[0].value,
            amountOutMinimum: null,
            deadline: Number(params[4].value),
            recipient: params[3].value,
          };
        case 'swapExactTokensForETH':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: params[0].value,
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[1].value,
            deadline: Number(params[4].value),
            recipient: params[3].value,
          };
        case 'swapETHForExactTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: null,
            amountInMaximum: value,
            amountOut: params[0].value,
            amountOutMinimum: null,
            deadline: Number(params[3].value),
            recipient: '', // todo fill correct value
          };
        case 'swapExactTokensForTokensSupportingFeeOnTransferTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: params[0].value,
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[1].value,
            deadline: Number(params[4].value),
            recipient: params[3].value,
          };
        case 'swapExactETHForTokensSupportingFeeOnTransferTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[1].value,
            amountIn: value,
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[0].value,
            deadline: Number(params[3].value),
            recipient: params[2].value,
          };
        case 'swapExactTokensForETHSupportingFeeOnTransferTokens':
          return {
            platform: platforms[platformData.platform],
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: params[2].value,
            amountIn: params[0].value,
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[1].value,
            deadline: Number(params[4].value),
            recipient: params[3].value,
          };
        default:
          return null;
      }
    };


    const decode = async ({ to, value, encodedData, networkId, from }) => {
      const isSupportedRes = isSupported({ to, value, encodedData, networkId, from });
      if (!isSupportedRes.result) {
        return null;
      }

      const platformData = networkIdPlatforms?.[networkId]?.[to] ?? {};
      const { platform, contractName } = platformData;

      abiDecoder.addABI(uniswapV2Router02Abi);

      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        throw new Error(`Contract is UniswapV2 but we are not able to decode the data.`);
      }

      const { name, params } = decodedData;
      const metaInfo = buildMetaInfo({ to, value, encodedData, networkId, from }, { name, params }, { platform, contractName });
      const response = evmCoreDecodingService.responseBuilder({ to, value, encodedData, networkId, from }, decodedData, metaInfo, null);
      return response;
    };

    return { decode, isSupported };
  }
);
