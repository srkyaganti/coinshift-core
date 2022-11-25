const { define } = require('src/containerHelper');

module.exports = define(
  'evmDataDecodingService',
  ({
    evmNativeTokenDecodingService,
    evmErc20DecodingService,
    evmSuperfluidDecodingService,
    evmMultiSendDecodingService,
    evmGnosisDecodingService,
    evmUniswapV2DecodingService,
    evmUniswapV3DecodingService,
    evmUnknownContractDecodingService,
    evmAaveDecodingService,
    logger,
  }) => {
    const responseBuilder = ({ to, value, encodedData, networkId, from }) => {
      const responseObj = {
        to,
        from,
        value: value ? `0x${Number(value).toString(16)}` : '0x0',
        networkId,
        rawData: encodedData,
      };

      return responseObj;
    };

    const decode = async ({ to, value, data: encodedData, networkId, from }) => {
      try {
        const myDecoders = [
          evmNativeTokenDecodingService,
          evmErc20DecodingService,
          evmSuperfluidDecodingService,
          evmMultiSendDecodingService,
          evmGnosisDecodingService,
          evmUniswapV2DecodingService,
          evmUniswapV3DecodingService,
          evmAaveDecodingService,
          evmUnknownContractDecodingService,
        ];

        for (const myDecoder of myDecoders) {
          const decodingResult = await myDecoder.decode({ to, value, encodedData, networkId, from }, decode);
          if (decodingResult != null) {
            return decodingResult;
          }
        }
      } catch (error) {
        logger.error(`Error while decoding :: `, error);
      }

      return responseBuilder({ to, value, encodedData, networkId, from });
    };

    return { decode };
  }
);
