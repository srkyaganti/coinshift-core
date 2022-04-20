const { define } = require('src/containerHelper');
const semver = require('semver');

module.exports = define('signingService', ({ gnosisAssets, config, web3, logger, constants: { ZERO_ADDRESS } }) => {
  // This function returns the types structure for signing offchain messages
  // following EIP712
  const getEip712MessageTypes = (isSafeVersionAbove130) => {
    const EIP712_DOMAIN_BEFORE_V130 = [{ type: 'address', name: 'verifyingContract' }];

    const EIP712_DOMAIN = [
      { type: 'uint256', name: 'chainId' },
      { type: 'address', name: 'verifyingContract' },
    ];

    return {
      EIP712Domain: isSafeVersionAbove130 ? EIP712_DOMAIN : EIP712_DOMAIN_BEFORE_V130,
      SafeTx: [
        { type: 'address', name: 'to' },
        { type: 'uint256', name: 'value' },
        { type: 'bytes', name: 'data' },
        { type: 'uint8', name: 'operation' },
        { type: 'uint256', name: 'safeTxGas' },
        { type: 'uint256', name: 'baseGas' },
        { type: 'uint256', name: 'gasPrice' },
        { type: 'address', name: 'gasToken' },
        { type: 'address', name: 'refundReceiver' },
        { type: 'uint256', name: 'nonce' },
      ],
    };
  };

  const eip712Signer = async ({ accountAddress, networkId, gnosisSafeVersionAbi, metadata }) => {
    const web3Instance = web3.getRpcWeb3Instance(config.networks[parseInt(networkId, 10)].networkRpcUrl);
    const gnosisSafeVersionContract = new web3Instance.eth.Contract(gnosisSafeVersionAbi, accountAddress);
    const safeVersion = await gnosisSafeVersionContract.methods.VERSION().call();
    const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');
    const domain = { verifyingContract: accountAddress, chainId: isSafeVersionAbove130 ? networkId : undefined };
    const types = getEip712MessageTypes(isSafeVersionAbove130);
    const typedData = { domain, types, metadata, primaryType: 'SafeTx' };
    logger.info(`EIP typed data :: ${JSON.stringify([accountAddress, JSON.stringify(typedData)])}`);
    return [accountAddress, JSON.stringify(typedData)];
  };

  return { eip712Signer };
});
