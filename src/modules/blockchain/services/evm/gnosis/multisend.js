const { define } = require('src/containerHelper');
const { Web3Adapter } = require('contract-proxy-kit');

module.exports = define('multiSendService', ({ config, gnosisAssets, web3 }) => {
  const DEFAULT_TX_OPERATION = 0;
  const DEFAULT_TX_VALUE = 0;
  const DEFAULT_TX_DATA = '0x';

  const getHexDataLength = (hexData) => Math.ceil((hexData.startsWith('0x') ? hexData.length - 2 : hexData.length) / 2);

  const standardizeTransaction = (tx) => ({
    operation: tx.operation || DEFAULT_TX_OPERATION,
    to: tx.to,
    value: tx.value || DEFAULT_TX_VALUE,
    data: tx.data || DEFAULT_TX_DATA,
  });

  const joinHexData = (operations) =>
    `0x${operations
      .map((operation) => {
        const stripped = operation.replace(/^0x/, '');
        return stripped.length % 2 === 0 ? stripped : `0${stripped}`;
      })
      .join('')}`;

  const encodeMultiSendCallData = async ({ operations, networkId }) => {
    if (operations.length === 0) {
      throw new Error('operations cannot be empty');
    }
    const numberNetworkId = parseInt(networkId, 10);
    const web3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);

    const multiSendAbi = gnosisAssets.latest.multiSend.abi;
    const multiSendAddress = gnosisAssets.latest.multiSend.networkAddresses[`${numberNetworkId}`];
    const multiSendContract = new web3Instance.eth.Contract(multiSendAbi, multiSendAddress);

    const ethLibAdapter = new Web3Adapter({ web3: web3Instance });

    const encodedOperations = operations
      .map((e) => standardizeTransaction(e))
      .map((tx) =>
        ethLibAdapter.abiEncodePacked(
          { type: 'uint8', value: tx.operation },
          { type: 'address', value: tx.to },
          { type: 'uint256', value: tx.value },
          { type: 'uint256', value: getHexDataLength(tx.data) },
          { type: 'bytes', value: tx.data }
        )
      );
    const multiSendRequest = joinHexData(encodedOperations);

    return multiSendContract.methods.multiSend(multiSendRequest).encodeABI();
  };

  return { encodeMultiSendCallData };
});
