const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmMultiSendDecodingService',
  ({
    logger,
    gnosisAssets: {
      latest: {
        multiSend: { abi: multiSendAbi },
        multiSendCallOnlyV130: { abi: multiSendCallOnlyAbi },
      },
    },
    evmCoreDecodingService,
    constants: { TRANSACTION },
  }) => {
    const networkIdAddressMapping = {
      1: {
        '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761': { contractName: 'Safe: Multi Send 1.3.0', abi: multiSendAbi },
        '0x40a2accbd92bca938b02010e17a5b8929b49130d': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      4: {
        '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761': { contractName: 'Safe: Multi Send 1.3.0', abi: multiSendAbi },
        '0x40a2accbd92bca938b02010e17a5b8929b49130d': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      // 5: {'0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761' : { contractName: 'Safe: Multi Send 1.3.0', abi : multiSendAbi  } },
      10: {
        '0x998739bfdaadde7c933b942a68053933098f9eda': { contractName: 'MultiSend', abi: multiSendAbi },
        '0xa1dabef33b3b82c7814b6d82a79e50f4ac44102b': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      56: {
        '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761': { contractName: 'Safe: Multi Send 1.3.0', abi: multiSendAbi },
        '0x40a2accbd92bca938b02010e17a5b8929b49130d': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      100: {
        '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761': { contractName: 'Safe: Multi Send 1.3.0', abi: multiSendAbi },
        '0x40a2accbd92bca938b02010e17a5b8929b49130d': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      137: {
        '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761': { contractName: 'Safe: Multi Send 1.3.0', abi: multiSendAbi },
        '0x40a2accbd92bca938b02010e17a5b8929b49130d': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      42161: {
        '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761': { contractName: 'Safe: Multi Send 1.3.0', abi: multiSendAbi },
        '0x40a2accbd92bca938b02010e17a5b8929b49130d': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
      43114: {
        '0x998739bfdaadde7c933b942a68053933098f9eda': { contractName: 'MultiSend', abi: multiSendAbi },
        '0xa1dabef33b3b82c7814b6d82a79e50f4ac44102b': { contractName: 'Safe: Multi Send Call Only 1.3.0 ', abi: multiSendCallOnlyAbi },
      },
    };

    const isSupported = ({ to, networkId }) => {
      const res = networkIdAddressMapping[networkId][to.toLowerCase()];
      return { result: !!res, info: res };
    };

    const decodeMultiSendOperations = async (multiSendData, networkId, evmDecoderFunc) => {
      let i = 0;
      const operations = [];

      while (i < multiSendData.length) {
        const to = `0x${multiSendData.slice(i + 2, i + 42)}`;
        const value = multiSendData.slice(i + 42, i + 106);
        const dataLength = Number(`0x${multiSendData.slice(i + 106, i + 170)}`) * 2;
        const data = `0x${multiSendData.slice(i + 170, i + 170 + dataLength)}`;
        i = i + 170 + dataLength;

        const nestedDecoder = { to, value, data, networkId };
        const decodedData = await evmDecoderFunc(nestedDecoder);

        operations.push(decodedData);
      }

      return operations;
    };

    const buildMetaInfo = ({ to, value, encodedData, networkId, from }, { name, params }, { contractName }) => {
      switch (name) {
        case 'multiSend':
          return {
            type: TRANSACTION.OPERATIONS.MULTI_SEND,
            to,
            contractName,
          };
        default: {
          return {
            success: false,
          };
        }
      }
    };

    const buildInternalTx = async ({ to, value, encodedData, networkId, from }, { name, params }, evmDecoderFunc) => {
      switch (name) {
        case 'multiSend':
          return decodeMultiSendOperations((params?.[0] ?? []).value.slice(2, (params?.[0] ?? []).value.length), networkId, evmDecoderFunc);
        default: {
          return {
            success: false,
          };
        }
      }
    };

    const decode = async ({ to, value, encodedData, networkId, from }, evmDecoderFunc) => {
      try {
        const isSupportedRes = isSupported({ to, value, encodedData, networkId, from });
        if (!isSupportedRes.result) {
          return null;
        }
        const contractInfo = isSupportedRes.info;
        abiDecoder.addABI(contractInfo.abi);
        const decodedData = abiDecoder.decodeMethod(encodedData);
        if (!decodedData) {
          throw new Error(`Contract is Multisend but we are not able to decode the data.`);
        }
        const { name, params } = decodedData;
        const metaInfo = buildMetaInfo({ to, value, encodedData, networkId, from }, { name, params }, contractInfo);
        const internalTransactions = await buildInternalTx({ to, value, encodedData, networkId, from }, { name, params }, evmDecoderFunc);
        const response = evmCoreDecodingService.responseBuilder(
          { to, value, encodedData, networkId, from },
          decodedData,
          metaInfo,
          internalTransactions
        );
        return response;
      } catch (error) {
        logger.error(error);
        return {
          success: false,
        };
      }
    };

    return { decode, isSupported };
  }
);
