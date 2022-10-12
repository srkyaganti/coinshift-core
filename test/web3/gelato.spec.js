const { infra, abis, config } = require('test/factory');

describe('Gelato Test Cases', async () => {
  const web3 = infra('web3');
  const networkId = 137;

  const opsAddress = '0x8c089073A9594a4FB03Fa99feee3effF0e2Bc58a';
  const gelatoKeeper = '0x8B0e2C6c6fEB348776DB4747b8124Df1082facFa';
  const _senderPrivateKey = 'REDACTED';

  const superTokenAddress = '0x745861AeD1EEe363b4AaA5F1994Be40b1e05Ff90';
  const underlyingTokenAddress = '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7';

  const interval = 3 * 60;

  const {
    evm: { gelatoOps: gelatoOpsAbi },
  } = abis;

  it('Create and submit Task', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);

    const executorBytes = web3.web3.eth.abi.encodeFunctionSignature('executor(address,address,address)');
    // input
    const resolverData = web3.web3.eth.abi.encodeFunctionCall(
      {
        inputs: [
          { internalType: 'address', name: '_user', type: 'address' },
          { internalType: 'address', name: '_superToken', type: 'address' },
          { internalType: 'address', name: '_liquidityToken', type: 'address' },
        ],
        name: 'checker',
        outputs: [
          { internalType: 'bool', name: '_canExec', type: 'bool' },
          { internalType: 'bytes', name: '_execPayload', type: 'bytes' },
        ],
        stateMutability: 'view',
        type: 'function',
      },
      ['0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f', superTokenAddress, underlyingTokenAddress]
    );

    const txData = gelatoContract.methods
      .createTimedTask(0, interval, gelatoKeeper, executorBytes, gelatoKeeper, resolverData, '0x0000000000000000000000000000000000000000', true)
      .encodeABI();
    console.log(txData);
    const tx = {
      to: opsAddress,
      gas: 2250000,
      gasPrice: 2 * 10 ** 11,
      data: txData,
    };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    const response = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
    console.log(response);
    console.log('taskId :: ', response.logs[1].topics[1]);
  });

  it('Get Task ID', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);
    const executorBytes = web3.web3.eth.abi.encodeFunctionSignature('executor(address,address,address)');
    const resolverHash = web3.web3.utils.keccak256(
      web3.web3.eth.abi.encodeParameters(
        ['address', 'bytes'],
        [
          gelatoKeeper,
          web3.web3.eth.abi.encodeFunctionCall(
            {
              inputs: [
                { internalType: 'address', name: '_user', type: 'address' },
                { internalType: 'address', name: '_superToken', type: 'address' },
                { internalType: 'address', name: '_liquidityToken', type: 'address' },
              ],
              name: 'checker',
              outputs: [
                { internalType: 'bool', name: '_canExec', type: 'bool' },
                { internalType: 'bytes', name: '_execPayload', type: 'bytes' },
              ],
              stateMutability: 'view',
              type: 'function',
            },
            ['0xbEE55639a3a486205E4F8703b642aa1F21Be662A', superTokenAddress, underlyingTokenAddress]
          ),
        ]
      )
    );
    console.log(
      await gelatoContract.methods
        .getTaskId(
          '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
          gelatoKeeper,
          executorBytes,
          true,
          '0x0000000000000000000000000000000000000000',
          resolverHash
        )
        .call()
    );
  });

  it('Cancel task by ID', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);
    const txData = gelatoContract.methods.cancelTask('0xc00a6bd174887629a810468f5043cd45f94bf9551eaa0a43c959f8b83ebf36cb').encodeABI();
    const tx = {
      to: opsAddress,
      gas: 2250000,
      gasPrice: 2 * 10 ** 9,
      data: txData,
    };
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(tx, _senderPrivateKey);
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    console.log(transactionHash);
  });

  it('Check task exist or not', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);
    const task = await gelatoContract.methods.taskCreator('0xa3474d68a8dc4de6de0c90124b4fe9c426be336c3b3c81324eae4b11e2751898').call();
    console.log(task);
  });

  it('Web timestamp', async () => {
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const result = await web3RpcInstance.eth.getBlock(11028926);
    console.log(new Date(result.timestamp * 1000));
  });
});
