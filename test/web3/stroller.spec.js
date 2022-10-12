const { infra, abis, config } = require('test/factory');

describe('Stroller Test Cases', () => {
  const strollerSmartContractAddress = '0x1166363D3005F96E6e2D940860BC346414E0cFB9';
  const ercRollOutStrategy = '0xa6C537b0e5162b6a220522D0657749144d1a180e';

  const userAddress = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
  const _senderPrivateKey = 'REDACTED';

  const superTokenAddress = '0x745861AeD1EEe363b4AaA5F1994Be40b1e05Ff90';
  const underlyingAddress = '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7';

  const networkId = 137;

  it('Create Top Up', async () => {
    const web3 = infra('web3');
    const {
      evm: { strollerManager },
    } = abis;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const stroller = new web3RpcInstance.eth.Contract(strollerManager, userAddress);
    const txData = stroller.methods
      .createTopUp(
        superTokenAddress,
        ercRollOutStrategy,
        underlyingAddress,
        Math.floor(Date.now() / 1000) + 3600 * 24 * 30,
        3600 * 24 * 2,
        3600 * 24 * 7
      )
      .encodeABI();
    const tx = {
      to: strollerSmartContractAddress,
      gas: 2250000,
      gasPrice: 2 * 10 ** 9,
      data: txData,
    };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    console.log(transactionHash);
  });

  it('Check Top Up', async () => {
    const web3 = infra('web3');
    const {
      evm: { strollerManager: strollerManagerAbi },
    } = abis;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const stroller = new web3RpcInstance.eth.Contract(strollerManagerAbi, strollerSmartContractAddress);
    const txData = await stroller.methods.checkTopUp(userAddress, superTokenAddress, underlyingAddress).call();
    console.log(txData);
  });

  it('Approve strategy', async () => {
    const bigNumber = infra('bigNumber');
    const web3 = infra('web3');
    const {
      evm: { erc20: erc20Abi },
    } = abis;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const erc20Contract = new web3RpcInstance.eth.Contract(erc20Abi, underlyingAddress);
    const txApproveData = erc20Contract.methods.approve(ercRollOutStrategy, bigNumber.wrap(1000 * 10 ** 18)).encodeABI();
    const tx = {
      to: underlyingAddress,
      gas: 2250000,
      gasPrice: 2 * 10 ** 9,
      data: txApproveData,
    };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    console.log(transactionHash);
  });

  it('Perform Top Up', async () => {
    const web3 = infra('web3');
    const {
      evm: { strollerManager: strollerManagerAbi },
    } = abis;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const stroller = new web3RpcInstance.eth.Contract(strollerManagerAbi, strollerSmartContractAddress);
    const txData = stroller.methods.performTopUp(userAddress, superTokenAddress, underlyingAddress).encodeABI();
    const tx = { to: strollerSmartContractAddress, gas: 2250000, gasPrice: 2 * 10 ** 9, data: txData };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    console.log(transactionHash);
  });
});
