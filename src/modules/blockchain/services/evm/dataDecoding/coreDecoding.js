const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define('evmCoreDecodingService', ({ networkContractAbiService, web3, constants: { TRANSACTION } }) => {
  // todo : support multiple possible implementations.
  const proxyVsImplContractAddrMapper = {
    '137': {
      '0xdef171fe48cf0115b1d80b88dc8eab59176fee57': {
        protocol: 'Paraswap v5: Augustus Swapper ',
        implementationAddr: '0x2674a5e9fddcd775b466c312441942bd5278e513',
      },
    },
    '1': {
      '0xdef1c0ded9bec7f1a1670819833240f027b25eff': {
        protocol: 'NativeOrdersFeature',
        implementationAddr: '0x1fcc3e6f76f7a96cd2b9d09f1d3c041ca1403c57',
      },
      '0x4d9079bb4165aeb4084c526a32695dcfd2f77381': {
        protocol: 'Across Protocol: Ethereum Spoke Pool V2 ',
        implementationAddr: '0x4d9079bb4165aeb4084c526a32695dcfd2f77381',
      },
    },
  };

  const tryDecodeProxy = async ({ to, encodedData, networkId }) => {
    let implAddr = proxyVsImplContractAddrMapper?.[networkId]?.[to.toLowerCase()]?.implementationAddr ?? null;
    if (!implAddr) {
      implAddr = await web3.findImplAddressOfProxyContract(to, networkId);
      if (!implAddr) {
        throw new Error(`Could not decode contract neither fetch Implementation contract. ${to}`);
      }
    }

    const contractAbi = await networkContractAbiService.getAbiForNetworkContract({
      networkId,
      contractAddress: implAddr,
    });

    abiDecoder.addABI(Array.isArray(contractAbi.abi) ? contractAbi.abi : JSON.parse(contractAbi.abi));
    const decodedData = abiDecoder.decodeMethod(encodedData);
    if (!decodedData) {
      throw new Error(`We downloaded ABI but not able to decode.`);
    }

    let contractName = contractAbi.contractName ?? 'Contract';

    try {
      if (contractName === TRANSACTION.OPERATIONS.UNKNOWN) contractName = await web3.getContractName(implAddr, networkId);
    } catch (e) {
      // should not break the logic.
    }

    return { decodedData, contractName };
  };

  const responseBuilder = ({ to, value, encodedData, networkId, from }, decodedData, metaInfo, internalTransactions) => {
    const responseObj = {
      to,
      from,
      value: value ? `0x${Number(value).toString(16)}` : '0x0',
      networkId,
      rawData: encodedData,
      decodedData,
      metaInfo,
      internalTransactions,
    };

    return responseObj;
  };

  return { tryDecodeProxy, responseBuilder };
});
