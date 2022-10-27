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
  }) => {
    const platforms = {
      UNISWAP_V2: {
        name: 'Uniswap V2',
        logo: 'https://assets.coingecko.com/coins/images/12504/large/uniswap-uni.png?1600306604',
        url: 'https://uniswap.org/',
      },
      SUSHI_SWAP: {
        name: 'SushiSwap',
        logo: 'https://assets.coingecko.com/coins/images/12271/large/512x512_Logo_no_chop.png?1606986688',
        url: 'https://sushi.com/',
      },
    };

    const networkIdPlatforms = {
      1: {
        '0xf164fC0Ec4E93095b804a4795bBe1e041497b92a': {
          platform: 'UNISWAP_V2',
        },
        '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D': {
          platform: 'UNISWAP_V2',
        },
        '0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F': {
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

    const isSupported = ({ contractAddress, networkId }) => !!networkIdPlatforms?.[networkId]?.[contractAddress];

    const decode = async ({ value, encodedData, contractAddress, networkId, accountAddress }) => {
      const platformData = networkIdPlatforms?.[networkId]?.[contractAddress] ?? {};

      if (!platformData) {
        return { success: false };
      }

      const { platform } = platformData;

      abiDecoder.addABI(uniswapV2Router02Abi);

      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        return { success: false };
      }

      const { name, params } = decodedData;

      switch (name) {
        case 'swapExactTokensForTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: params[0].value,
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[1].value,
              deadline: Number(params[4].value),
              recipient: params[3].value,
            },
          };
        case 'swapTokensForExactTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: null,
              amountInMaximum: params[1].value,
              amountOut: params[0].value,
              amountOutMinimum: null,
              deadline: Number(params[4].value),
              recipient: params[3].value,
            },
          };
        case 'swapExactETHForTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[1].value,
              amountIn: value,
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[0].value,
              deadline: Number(params[3].value),
              recipient: params[2].value,
            },
          };
        case 'swapTokensForExactETH':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: null,
              amountInMaximum: params[1].value,
              amountOut: params[0].value,
              amountOutMinimum: null,
              deadline: Number(params[4].value),
              recipient: params[3].value,
            },
          };
        case 'swapExactTokensForETH':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: params[0].value,
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[1].value,
              deadline: Number(params[4].value),
              recipient: params[3].value,
            },
          };
        case 'swapETHForExactTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: null,
              amountInMaximum: value,
              amountOut: params[0].value,
              amountOutMinimum: null,
              deadline: Number(params[3].value),
              recipient: accountAddress,
            },
          };
        case 'swapExactTokensForTokensSupportingFeeOnTransferTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: params[0].value,
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[1].value,
              deadline: Number(params[4].value),
              recipient: params[3].value,
            },
          };
        case 'swapExactETHForTokensSupportingFeeOnTransferTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[1].value,
              amountIn: value,
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[0].value,
              deadline: Number(params[3].value),
              recipient: params[2].value,
            },
          };
        case 'swapExactTokensForETHSupportingFeeOnTransferTokens':
          return {
            success: true,
            data: {
              platform: platforms[platform],
              rawTransaction: {
                to: contractAddress,
                value: '0',
                data: encodedData,
                decodedData,
              },
              type: TRANSACTION.OPERATIONS.SWAP,
              path: params[2].value,
              amountIn: params[0].value,
              amountInMaximum: null,
              amountOut: null,
              amountOutMinimum: params[1].value,
              deadline: Number(params[4].value),
              recipient: params[3].value,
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
