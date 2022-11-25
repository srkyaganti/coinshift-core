const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmUnknownContractDecodingService',
  ({ networkContractAbiService, web3, evmCoreDecodingService, constants: { TRANSACTION } }) => {
    const isSupported = async ({ networkId, to }) => {
      try {
        const contractAbi = await networkContractAbiService.getAbiForNetworkContract({ networkId, contractAddress: to });
        return { result: !!contractAbi, info: contractAbi };
      } catch (error) {
        return { result: false, info: null };
      }
    };


    const decode = async ({ to, value, encodedData, networkId, from }) => {
      const isSupportedRes = await isSupported({ to, value, encodedData, networkId, from });

      if (!isSupportedRes.result) {
        return null;
      }
      const abi = isSupportedRes.info;
      const { abi: abiJson } = abi;
      abiDecoder.addABI(Array.isArray(abiJson) ? abiJson : JSON.parse(abiJson));
      let decodedData = abiDecoder.decodeMethod(encodedData);
      const contractName = abi.contractName ?? 'Contract';

      if (!decodedData) {
        const proxyDecodeResult = await evmCoreDecodingService.tryDecodeProxy({ to, encodedData, networkId });
        decodedData = proxyDecodeResult.decodedData;
      }

      const metaInfo = { type: TRANSACTION.OPERATIONS.UNKNOWN, contractName };
      return evmCoreDecodingService.responseBuilder({ to, value, encodedData, networkId, from }, decodedData, metaInfo, null);
    };

    return { decode, isSupported };
  }
);
