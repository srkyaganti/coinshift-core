const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');
const semver = require('semver');

module.exports = define('evmGnosisDecodingService', ({ gnosisAssets, constants: { TRANSACTION }, logger, web3, config }) => {
  const isSupported = async ({ contractAddress, networkId }) => {
    try {
      const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const contract = new web3Instance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, contractAddress);
      const safeVersion = await contract.methods.VERSION().call();
      return !!safeVersion;
    } catch (error) {
      logger.error(`Error while check gnosis safe operations supported or not`, error);
      return false;
    }
  };

  const decode = async ({ encodedData, contractAddress, networkId }) => {
    try {
      const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const safeVersionContract = new web3Instance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, contractAddress);
      const safeVersion = await safeVersionContract.methods.VERSION().call();

      const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');
      const gnosisAbi = isSafeVersionAbove130 ? gnosisAssets['v1.3.0'].gnosisSafe.abi : gnosisAssets['v1.2.0'].gnosisSafe.abi;

      abiDecoder.addABI(gnosisAbi);
      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        return { success: false };
      }

      const { name, params } = decodedData;

      switch (name) {
        case 'addOwnerWithThreshold':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
              owner: params[0].value,
              threshold: Number(params[1].value),
            },
          };
        case 'removeOwner':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.REMOVE_OWNER,
              owner: params[1].value,
              threshold: Number(params[2].value),
            },
          };
        case 'swapOwner':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SWAP_OWNER,
              oldOwner: params[1].value,
              newOwner: params[2].value,
            },
          };
        case 'changeThreshold':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
              threshold: Number(params[0].value),
            },
          };
        default:
          return {
            success: false,
          };
      }
    } catch (error) {
      logger.error(`Error while getting gnosis safe operations`, error);
      return { success: false };
    }
  };

  return { decode, isSupported };
});
