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
    logger,
  }) => {
    const decode = async ({ to, value, data: encodedData, networkId, accountAddress }) => {
      try {
        const operations = [];
        const contractAddress = to;

        // native token decoding
        if (await evmNativeTokenDecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmNativeTokenDecodingService is supported');
          const operation1 = await evmNativeTokenDecodingService.decode({ to, value, encodedData, contractAddress, networkId });
          if (operation1.success) {
            operations.push(operation1.data);
          }
        }

        // multisend
        if (await evmMultiSendDecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmMultiSendDecodingService is supported');
          const operation2 = await evmMultiSendDecodingService.decode({ to, value, encodedData, contractAddress, networkId });
          if (operation2.success) {
            operations.push(...(await operation2.operations.map((operation) => operations.push(operation))));
          }
        }

        // erc20
        if (await evmErc20DecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmErc20DecodingService is supported');
          const operation3 = await evmErc20DecodingService.decode({ to, value, encodedData, contractAddress, networkId });
          if (operation3.success) {
            operations.push(operation3.data);
          }
        }

        // superfluid operations
        if (await evmSuperfluidDecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmSuperfluidDecodingService is supported');
          const operation4 = await evmSuperfluidDecodingService.decode({ to, value, encodedData, contractAddress, networkId });
          if (operation4.success) {
            operations.push(operation4.data);
          }
        }

        // gnosis safe operations
        if (await evmGnosisDecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmGnosisDecodingService is supported');
          const operation5 = await evmGnosisDecodingService.decode({ to, value, encodedData, contractAddress, networkId });
          if (operation5.success) {
            operations.push(operation5.data);
          }
        }

        // uniswap v2 - sushiswap,
        if (await evmUniswapV2DecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmUniswapV2DecodingService is supported');
          const operation5 = await evmUniswapV2DecodingService.decode({ to, value, encodedData, contractAddress, networkId, accountAddress });
          if (operation5.success) {
            operations.push(operation5.data);
          }
        }

        // uniswap v3
        if (await evmUniswapV3DecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmUniswapV3DecodingService is supported');
          const operation5 = await evmUniswapV3DecodingService.decode({ to, value, encodedData, contractAddress, networkId, accountAddress });
          if (operation5.success) {
            operations.push(operation5.data);
          }
        }

        // TODO: 1inch
        // TODO: paraswap
        // TODO: aave
        // TODO: compound
        // TODO: curve

        // unknown operations
        if (await evmUnknownContractDecodingService.isSupported({ to, value, encodedData, contractAddress, networkId })) {
          logger.info('evmUnknownContractDecodingService is supported');
          const operation6 = await evmUnknownContractDecodingService.decode({ to, value, encodedData, contractAddress, networkId, accountAddress });
          if (operation6.success) {
            operations.push(operation6.data);
          }
        }

        return { success: true, operations };
      } catch (error) {
        logger.error(`Error while decoding :: `, error);
        return { success: false };
      }
    };

    return { decode };
  }
);
