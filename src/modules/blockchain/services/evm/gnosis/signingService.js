const { define } = require('src/containerHelper');
const semver = require('semver');

const gnosisSafeVersionAbi = [
  {
    constant: true,
    inputs: [],
    name: 'VERSION',
    outputs: [{ name: '', type: 'string' }],
    payable: false,
    stateMutability: 'view',
    type: 'function',
  },
];

module.exports = define('signingService', ({ gnosisAssets, config, web3, logger, constants: { ZERO_ADDRESS } }) => {
  const signTypedData = async (accountAddress, typedData, web3Instance) => {
    try {
      console.log(web3.web3.eth);
      const signature = await web3Instance.eth.signTypedData(typedData, accountAddress);
      //   const signature = await web3Instance.currentProvider.sendAsync('eth_signTypedData_v3', [
      //     accountAddress,
      //     JSON.stringify({
      //       domain: typedData.domain,
      //       types: typedData.types,
      //       message: typedData.message,
      //       primaryType: 'SafeTx',
      //     }),
      //   ]);
      console.log(signature);
      if (signature) {
        return signature.replace('0x', '');
      }
      throw new Error('Signature generation failed');
    } catch (err) {
      logger.error(`Error while generating signature`, err);
      throw err;
    }
  };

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

  const eip712Signer = async ({ accountAddress, networkId }) => {
    const to = gnosisAssets.latest.multiSend.networkAddresses[networkId];
    const value = 0;
    const operation = 1; // DELEGATECALL
    const gasPrice = 0;
    const baseGas = 0;
    const gasToken = ZERO_ADDRESS;
    const refundReceiver = ZERO_ADDRESS;
    const safeTxGas = 40000;
    const nonce = 298; // hardcode for now
    const data = '0x807ddc9cc200848b95dfb2f3a0a34391cb98da0fa59cbedfec7278aeec06dba7'; // hardcode for now
    const web3Instance = web3.getRpcWeb3Instance(config.networks[parseInt(networkId, 10)].networkRpcUrl);
    const gnosisSafeVersionContract = new web3Instance.eth.Contract(gnosisSafeVersionAbi, accountAddress);
    const safeVersion = await gnosisSafeVersionContract.methods.VERSION().call();
    const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');
    const domain = {
      verifyingContract: accountAddress,
      chainId: isSafeVersionAbove130 ? networkId : undefined,
    };

    const types = getEip712MessageTypes(isSafeVersionAbove130);
    const message = {
      to,
      value,
      data,
      operation,
      safeTxGas,
      baseGas,
      gasPrice,
      gasToken,
      refundReceiver,
      nonce,
    };
    const typedData = {
      domain,
      types,
      message,
    };
    const signatureBytes = '0x';
    const signature = await signTypedData(accountAddress, typedData, web3Instance);
    return signatureBytes + signature;
  };

  return {
    eip712Signer,
  };
});
