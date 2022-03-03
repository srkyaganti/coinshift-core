const { define } = require('src/containerHelper');
const { MultiCall } = require('eth-multicall');

module.exports = define('gnosisService', ({ logger, config, gnosisAssets, web3 }) => {
  const getOwnersAbi = [
    {
      constant: true,
      inputs: [],
      name: 'getOwners',
      outputs: [
        {
          internalType: 'address[]',
          name: '',
          type: 'address[]',
        },
      ],
      payable: false,
      stateMutability: 'view',
      type: 'function',
    },
  ];

  const getSafeOwners = async ({ requests }) => {
    try {
      requests = Array.isArray(requests) ? requests : [requests];

      const networkWeb3Mapping = {};
      const networkMultiCallMapping = {};
      const networkMultiCallRequestMapping = {};

      requests.forEach(({ address, networkId }) => {
        const numberNetworkId = parseInt(networkId, 10);
        let rpcWeb3Instance;
        if (Object.prototype.hasOwnProperty.call(networkWeb3Mapping, numberNetworkId)) {
          rpcWeb3Instance = networkWeb3Mapping[numberNetworkId];
        } else {
          rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);

          networkWeb3Mapping[numberNetworkId] = rpcWeb3Instance;
          const multiCallContractAddress = config.networks[numberNetworkId].multiCallContract;
          networkMultiCallMapping[numberNetworkId] = new MultiCall(rpcWeb3Instance, multiCallContractAddress);
        }

        const gnosisContract = new rpcWeb3Instance.eth.Contract(getOwnersAbi, address);

        const request = {
          safeAddress: address,
          networkId: `${numberNetworkId}`,
          owners: gnosisContract.methods.getOwners(),
        };

        if (Object.prototype.hasOwnProperty.call(networkMultiCallRequestMapping, numberNetworkId)) {
          networkMultiCallRequestMapping[numberNetworkId].push(request);
        } else {
          networkMultiCallRequestMapping[numberNetworkId] = [request];
        }
      });

      const multiCallPromises = [];
      for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
        multiCallPromises.push(multiCall.all([networkMultiCallRequestMapping[networkId]]));
      }
      const multiCallResponse = await Promise.all(multiCallPromises);
      return multiCallResponse
        .flat(2)
        .map(({ safeAddress: address, networkId, owners }) => ({ address, networkId: parseInt(networkId, 10), owners }));
    } catch (error) {
      logger.error(`Error while getting safe owners for request ${JSON.stringify(requests)}`, error);
      throw error;
    }
  };

  const createSafeCallData = async ({ threshold: stringThreshold = '1', networkId: stringNetworkId, ownerAddresses }) => {
    const networkId = parseInt(stringNetworkId, 10);
    const threshold = parseInt(stringThreshold, 10);

    const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
    const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

    const gnosisSafeL2ContractAddress = gnosisAssets.latest.gnosisSafeL2.networkAddresses[stringNetworkId];
    const gnosisSafeL2Abi = gnosisAssets.latest.gnosisSafeL2.abi;
    const gnosisSafeL2MasterContract = new web3Instance.eth.Contract(gnosisSafeL2Abi, gnosisSafeL2ContractAddress);

    const proxyFactoryContractAddress = gnosisAssets.latest.proxyFactory.networkAddresses[stringNetworkId];
    const proxyFactoryAbi = gnosisAssets.latest.proxyFactory.abi;
    const proxyFactoryContract = new web3Instance.eth.Contract(proxyFactoryAbi, proxyFactoryContractAddress);

    const creationData = gnosisSafeL2MasterContract.methods
      .setup(ownerAddresses, threshold, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, 0, ZERO_ADDRESS)
      .encodeABI();

    const gasLimit = await proxyFactoryContract.methods.createProxy(gnosisSafeL2ContractAddress, creationData).estimateGas();

    const calldata = proxyFactoryContract.methods.createProxy(gnosisSafeL2ContractAddress, creationData).encodeABI();

    return { networkId, calldata, gasLimit, to: proxyFactoryContractAddress };
  };

  const constructTransactionCallData = async ({ operations = [] }) => {
    logger.info(operations);
  };

  return { createSafeCallData, constructTransactionCallData, getSafeOwners };
});
