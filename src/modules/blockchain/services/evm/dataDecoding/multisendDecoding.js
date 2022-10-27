const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmMultiSendDecodingService',
  ({
    logger,
    gnosisAssets: {
      latest: {
        multiSend: { abi: multiSendAbi },
      },
    },
    constants: { TRANSACTION },
  }) => {
    const networkIdAddressMapping = {
      1: '0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
      4: '0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
      10: '0x998739BFdAAdde7C933B942a68053933098f9EDa',
      56: '0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
      100: '0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
      137: '0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
      42161: '0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
      43114: '0x998739BFdAAdde7C933B942a68053933098f9EDa',
    };

    const isSupported = ({ contractAddress, networkId }) => networkIdAddressMapping[networkId] === contractAddress;

    const decodeMultiSendOperations = (multiSendData) => {
      let i = 0;
      const operations = [];

      while (i < multiSendData.length) {
        const to = `0x${multiSendData.slice(i + 1, i + 42)}`;
        const value = multiSendData.slice(i + 42, i + 106);
        const dataLength = Number(`0x${multiSendData.slice(i + 106, i + 170)}`) * 2;
        const data = `0x${multiSendData.slice(i + 170, i + 170 + dataLength)}`;
        i = i + 170 + dataLength;

        operations.push({
          to,
          value,
          data,
        });
      }

      return operations;
    };

    const decode = async ({ encodedData }) => {
      try {
        abiDecoder.addABI(multiSendAbi);
        const decodedData = abiDecoder.decodeMethod(encodedData);

        if (!decodedData) {
          return { success: false };
        }

        const { name, params } = decodedData;

        switch (name) {
          case 'multiSend':
            return {
              success: true,
              data: {
                type: TRANSACTION.OPERATIONS.MULTI_SEND,
                operations: decodeMultiSendOperations((params?.[0] ?? []).slice(0, 2)),
              },
            };
          default: {
            return {
              success: false,
            };
          }
        }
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
