const { define } = require('src/containerHelper');

module.exports = define(
  'emvOperationEncodingGnosisRemoveOwner',
  ({
    web3,
    gnosisAssets,
    logger,
    CustomError,
    constants: {
      gnosis: { SENTINEL_ADDRESS },
      OWNER_NOT_EXIST,
    },
    config,
  }) => {
    const encode = async (operation, networkId, safeAddress) => {
      const { owner, threshold } = operation;

      const numberNetworkId = parseInt(networkId, 10);

      const web3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);

      const { abi } = gnosisAssets.latest.gnosisSafe;
      const contract = new web3Instance.eth.Contract(abi, safeAddress);

      const [owners, existingThreshold] = await Promise.all([contract.methods.getOwners().call(), contract.methods.getThreshold().call()]);

      const oldOwnerIndex = owners.findIndex((e) => e === owner);

      if (oldOwnerIndex < 0) {
        // TODO: throw error;
        logger.error('cant remove owner who does not exist');
        throw new CustomError(OWNER_NOT_EXIST.code, OWNER_NOT_EXIST.status, 'Cant remove owner who does not exist');
      }

      const prevOwner = oldOwnerIndex === 0 ? SENTINEL_ADDRESS : owners[oldOwnerIndex - 1];

      return {
        operation: 0,
        to: safeAddress,
        value: 0,
        data: contract.methods.removeOwner(prevOwner, owner, threshold ?? existingThreshold).encodeABI(),
      };
    };

    return { encode };
  }
);
