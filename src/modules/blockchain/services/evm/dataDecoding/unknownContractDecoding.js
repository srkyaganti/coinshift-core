const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define('evmUnknownContractDecodingService', ({ networkContractAbiService, constants: { TRANSACTION } }) => {
  const isSupported = async ({ networkId, contractAddress }) => {
    try {
      return !!(await networkContractAbiService.getAbiForNetworkContract({ networkId, contractAddress }));
      // eslint-disable-next-line no-empty
    } catch (error) {
      return false;
    }
  };

  const decode = async ({ encodedData, contractAddress, networkId }) => {
    let abi;
    try {
      await networkContractAbiService.getAbiForNetworkContract({ networkId, contractAddress });
      // eslint-disable-next-line no-empty
    } catch (error) {}

    if (!abi) {
      return {
        success: false,
      };
    }

    const { abi: abiJson } = abi;

    abiDecoder.addABI(abiJson);
    const decodedData = abiDecoder.decodeMethod(encodedData);

    if (!decodedData) {
      return { success: false };
    }

    return {
      success: true,
      data: {
        type: TRANSACTION.OPERATIONS.UNKNOWN,
        rawTransaction: {
          to: contractAddress,
          value: '0',
          data: encodedData,
          decodedData,
        },
      },
    };
  };

  return { decode, isSupported };
});
