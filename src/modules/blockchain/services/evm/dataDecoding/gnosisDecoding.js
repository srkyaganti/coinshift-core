const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');
const semver = require('semver');

module.exports = define('evmGnosisDecodingService', ({ gnosisAssets, evmCoreDecodingService, constants: { TRANSACTION }, logger, web3, config }) => {
  const isSupported = async ({ to, networkId }) => {
    try {
      logger.info('test');
      logger.info('test');
      logger.info('test');
      const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const contract = new web3Instance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, to);
      const safeVersion = await contract.methods.VERSION().call();
      return { result: !!safeVersion, info: safeVersion };
    } catch (error) {
      logger.error(`Error while check gnosis safe operations supported or not`, error);
      return false;
    }
  };

  const buildMetaInfo = ({ to, value, encodedData, networkId, from }, { name, params }) => {
    switch (name) {
      case 'addOwnerWithThreshold':
        return {
          type: TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
          owner: params[0].value,
          threshold: Number(params[1].value),
        };
      case 'removeOwner':
        return {
          type: TRANSACTION.OPERATIONS.REMOVE_OWNER,
          owner: params[1].value,
          threshold: Number(params[2].value),
        };
      case 'swapOwner':
        return {
          type: TRANSACTION.OPERATIONS.SWAP_OWNER,
          oldOwner: params[1].value,
          newOwner: params[2].value,
        };
      case 'changeThreshold':
        return {
          type: TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
          threshold: Number(params[0].value),
        };
      case 'execTransaction':
        return null;
      default:
        return {
          success: false,
        };
    }
  };

  const buildInternalTx = async ({ to, value, encodedData, networkId, from }, { name, params }, evmDecoderFunc) => {
    switch (name) {
      case 'addOwnerWithThreshold':
        return null;
      case 'removeOwner':
        return null;
      case 'swapOwner':
        return null;
      case 'changeThreshold':
        return null;
      case 'execTransaction': {
        const nestedTxInput = { to: params[0].value, value: params[1].value, data: params[2].value, networkId, from };
        const nestedDecodedTx = await evmDecoderFunc(nestedTxInput);
        return nestedDecodedTx ? [nestedDecodedTx] : null;
      }
      default:
        return {
          success: false,
        };
    }
  };

  const decode = async ({ to, value, encodedData, networkId, from }, evmDecoderFunc) => {
    const isSupportedRes = await isSupported({ to, value, encodedData, networkId, from });
    if (!isSupportedRes.result) {
      return null;
    }
    const safeVersion = isSupportedRes.info;
    const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');
    const gnosisAbi = isSafeVersionAbove130 ? gnosisAssets['v1.3.0'].gnosisSafe.abi : gnosisAssets['v1.2.0'].gnosisSafe.abi;

    abiDecoder.addABI(gnosisAbi);
    const decodedData = abiDecoder.decodeMethod(encodedData);
    console.log(decodedData);
    if (!decodedData) {
      throw new Error(`Error while decoding gnosis safe operations. safeVersion : ${safeVersion}`);
    }

    const { name, params } = decodedData;
    const metaInfo = buildMetaInfo({ to, value, encodedData, networkId, from }, { name, params });
    const internalTransactions = await buildInternalTx({ to, value, encodedData, networkId, from }, { name, params }, evmDecoderFunc);
    const response = evmCoreDecodingService.responseBuilder({ to, value, encodedData, networkId, from }, decodedData, metaInfo, internalTransactions);
    return response.internalTransactions[0];
  };

  return { decode, isSupported };
});
