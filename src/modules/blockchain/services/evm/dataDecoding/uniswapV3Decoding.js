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
    evmCoreDecodingService,
    constants: { TRANSACTION },
  }) => {
    const platforms = {
      UNISWAP_V3: {
        name: 'Uniswap V3',
        icons: ['https://assets.coingecko.com/coins/images/12504/large/uniswap-uni.png?1600306604'],
        url: 'https://uniswap.org/',
      },
    };

    const networkIdPlatforms = {
      1: {
        '0xe592427a0aece92de3edee1f18e0157c05861564': {
          platform: 'UNISWAP_V3',
          contractName: 'Uniswap V3: Router',
          abi: 'swapRouter',
        },
        '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45': {
          // proxy-contract
          platform: 'UNISWAP_V3',
          contractName: 'Uniswap V3: Router 2',
          abi: 'swapRouter',
        },
      },
      4: {},
      56: {},
      43114: {},
      42161: {},
      100: {},
      10: {},
      137: {
        '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45': {
          platform: 'UNISWAP_V3',
          contractName: 'Uniswap V3: Router 2',
          abi: 'swapRouter',
        },
      },
    };

    const isSupported = ({ to, networkId }) => {
      const res = networkIdPlatforms?.[networkId]?.[to.toLowerCase()];
      return { result: !!res, info: res };
    };

    const buildMetaInfo = ({ to, value, encodedData, networkId, from }, { name, params }, platformData) => {
      // TODO: implement other methods
      switch (name) {
        case 'exactInputSingle':
          return {
            platform: platforms[platformData.platform] ?? {},
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: [params[0].value[0], params[0].value[1]],
            fee: params[0].value[2],
            recipient: params[0].value[3],
            deadline: Number(params[0].value[4]),
            amountIn: params[0].value[5],
            amountOutMinimum: params[0].value[6],
          };
        case 'exactInput':
          return {
            type: TRANSACTION.OPERATIONS.SWAP,
            platform: platforms[platformData.platform] ?? {},
            contractName: platformData.contractName,
            path: [params[0].value[0].slice(0, 42), params[0].value[0].slice(-42)],
            amountIn: params[0].value[3],
            amountInMaximum: null,
            amountOut: null,
            amountOutMinimum: params[0].value[4],
            deadline: Number(params[0].value[2]),
            recipient: params[0].value[1],
          };
        case 'exactOutputSingle':
          return {
            platform: platforms[platformData.platform] ?? {},
            contractName: platformData.contractName,
            type: TRANSACTION.OPERATIONS.SWAP,
            path: [params[0].value, params[5].value],
            amountIn: null,
            amountInMaximum: params[0].value[6],
            amountOut: params[0].value[5],
            amountOutMinimum: null,
            deadline: Number(params[0].value[4]),
            recipient: params[0].value[3],
          };
        case 'exactOutput':
          return {
            type: TRANSACTION.OPERATIONS.SWAP,
            platform: platforms[platformData.platform] ?? {},
            contractName: platformData.contractName,
            path: [params[0].value[0].slice(0, 42), params[0].value[0].slice(-42)],
            amountIn: null,
            amountInMaximum: params[0].value[4],
            amountOut: params[0].value[3],
            amountOutMinimum: null,
            deadline: Number(params[0].value[2]),
            recipient: params[0].value[1],
          };
        case 'multicall':
          return {
            type: TRANSACTION.OPERATIONS.MULTI_CALL,
            platform: platforms[platformData.platform] ?? {},
            deadline: params[0].value,
            contractName: platformData.contractName,
          };
        default:
          return {
            success: false,
          };
      }
    };

    const buildInternalTx = async ({ to, value, encodedData, networkId, from }, { name, params }, evmDecoderFunc) => {
      switch (name) {
        case 'exactInputSingle':
          return null;
        case 'exactInput':
          return null;
        case 'exactOutputSingle':
          return null;
        case 'exactOutput':
          return null;
        case 'multicall': {
          const myData = params[1].value[0];
          const nestedDecodedTx = await evmDecoderFunc({ to, value, data: myData, networkId, from });
          return nestedDecodedTx ? [nestedDecodedTx] : null;
        }
        default:
          return {
            success: false,
          };
      }
    };


    const decode = async ({ to, value, encodedData, networkId, from }, evmDecoderFunc) => {
      const isSupportedRes = isSupported({ to, value, encodedData, networkId, from });
      if (!isSupportedRes.result) {
        return null;
      }

      const platformData = isSupportedRes.info;

      const { platform, abi, contractName } = platformData;
      logger.info(platform);

      switch (abi) {
        case 'swapRouter':
          abiDecoder.addABI(swapRouterAbi);
          break;
        default:
          throw new Error(`UniswapV3 abi not defined.`);
      }
      const decodedData = abiDecoder.decodeMethod(encodedData);
      if (!decodedData) {
        throw new Error(`Contract is UniswapV3 but we are not able to decode the data.`);
      }

      const { name, params } = decodedData;
      const metaInfo = buildMetaInfo({ to, value, encodedData, networkId, from }, { name, params }, { platform, contractName });
      const internalTransactions = await buildInternalTx({ to, value, encodedData, networkId, from }, { name, params }, evmDecoderFunc);
      const response = evmCoreDecodingService.responseBuilder(
        { to, value, encodedData, networkId, from },
        decodedData,
        metaInfo,
        internalTransactions
      );
      return response;
    };

    return { decode, isSupported };
  }
);
