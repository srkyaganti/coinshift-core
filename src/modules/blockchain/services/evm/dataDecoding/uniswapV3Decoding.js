const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmUniswapV3DecodingService',
  ({
    abis: {
      evm: {
        uniswap: {
          v3: { swapRouter: swapRouterAbi },
        },
      },
    },
    logger,
    constants: { TRANSACTION },
  }) => {
    const platforms = {
      UNISWAP_V3: {
        name: 'Uniswap V3',
        logo: 'https://assets.coingecko.com/coins/images/12504/large/uniswap-uni.png?1600306604',
        url: 'https://uniswap.org/',
      },
    };

    const networkIdPlatforms = {
      1: {
        '0xE592427A0AEce92De3Edee1F18E0157C05861564': {
          platform: 'UNISWAP_V3',
          abi: 'swapRouter',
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

    const isSupported = ({ contractAddress, networkId }) => !!networkIdPlatforms?.[networkId]?.[contractAddress];

    const decode = async ({ encodedData, contractAddress, networkId }) => {
      const platformData = networkIdPlatforms?.[networkId]?.[contractAddress] ?? {};

      if (!platformData) {
        return { success: false };
      }

      const { platform, abi } = platformData;

      logger.info(platform);

      switch (abi) {
        case 'swapRouter':
          abiDecoder.addABI(swapRouterAbi);
          break;
        default:
          return { success: false };
      }

      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        return { success: false };
      }

      const { name, params } = decodedData;

      logger.info(params);

      // TODO: implement other methods
      switch (name) {
        case 'exactInputSingle':
          return {
            success: true,
            data: {
              platform: platforms[platform] ?? {},
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: [params[0].value, params[5].value],
              amountIn: params[0].value[5],
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[0].value[6],
              deadline: Number(params[0].value[4]),
              recipient: params[0].value[3],
            },
          };
        case 'exactInput':
          return {
            success: true,
            data: {
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              platform: platforms[platform] ?? {},
              path: [params[0].value[0].slice(0, 42), params[0].value[0].slice(-42)],
              amountIn: params[0].value[3],
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[0].value[4],
              deadline: Number(params[0].value[2]),
              recipient: params[0].value[1],
            },
          };
        case 'exactOutputSingle':
          return {
            success: true,
            data: {
              platform: platforms[platform] ?? {},
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: [params[0].value, params[5].value],
              amountIn: null,
              amountInMaximum: params[0].value[6],
              amountOut: params[0].value[5],
              amountOutMinimum: null,
              deadline: Number(params[0].value[4]),
              recipient: params[0].value[3],
            },
          };
        case 'exactOutput':
          return {
            success: true,
            data: {
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              platform: platforms[platform] ?? {},
              path: [params[0].value[0].slice(0, 42), params[0].value[0].slice(-42)],
              amountIn: null,
              amountInMaximum: params[0].value[4],
              amountOut: params[0].value[3],
              amountOutMinimum: null,
              deadline: Number(params[0].value[2]),
              recipient: params[0].value[1],
            },
          };
        default:
          return {
            success: false,
          };
      }
    };

    return { decode, isSupported };
  }
);
