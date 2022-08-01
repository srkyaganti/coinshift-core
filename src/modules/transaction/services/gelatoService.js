const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define(
  'gelatoService',
  ({
    config,
    web3,
    constants: { STREAMING, events, notifications, ZERO_ADDRESS },
    eventService,
    abis: {
      evm: { gelatoOps: gelatoOpsAbi, strollerManager },
    },
    logger,
    container,
    superTokenService,
    gelatoTaskRepository,
    bigNumber,
  }) => {
    const checkerAbi = {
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
    };

    const findTask = async (data) => {
      const { sender, tokenAddress } = data;
      const result = await gelatoTaskRepository.findBy(['id', 'isActive'], { sender, tokenAddress });
      result && result.get({ plain: true });
      return result;
    };

    const getGelatoTaskId = async ({ web3RpcInstance, networkId, superTokenAddress, underlyingTokenAddress, accountAddress }) => {
      const { opsAddress, gelatoKeeper } = STREAMING[networkId];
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
              [accountAddress, superTokenAddress, underlyingTokenAddress]
            ),
          ]
        )
      );
      return gelatoContract.methods
        .getTaskId(config.gelato.walletAddress, gelatoKeeper, executorBytes, true, '0x0000000000000000000000000000000000000000', resolverHash)
        .call()
        .catch(() => null);
    };

    const checkTaskIsRunning = async ({ web3RpcInstance, networkId, taskId }) => {
      const { opsAddress } = STREAMING[networkId];
      const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);
      const task = await gelatoContract.methods.taskCreator(taskId).call();
      return task !== ZERO_ADDRESS;
    };

    const _formCreateTaskTxData = ({ web3RpcInstance, networkId, superTokenAddress, underlyingTokenAddress, accountAddress }) => {
      const interval = 3 * 60;
      const { opsAddress, gelatoKeeper } = STREAMING[networkId];
      const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);
      const executorBytes = web3.web3.eth.abi.encodeFunctionSignature('executor(address,address,address)');
      const resolverData = web3.web3.eth.abi.encodeFunctionCall(checkerAbi, [accountAddress, superTokenAddress, underlyingTokenAddress]);
      const txData = gelatoContract.methods
        .createTimedTask(0, interval, gelatoKeeper, executorBytes, gelatoKeeper, resolverData, '0x0000000000000000000000000000000000000000', true)
        .encodeABI();
      return { to: opsAddress, gas: 2250000, gasPrice: 2 * 10 ** 11, data: txData };
    };

    const _formDeleteTaskTxData = ({ web3RpcInstance, networkId, taskId }) => {
      const { opsAddress } = STREAMING[networkId];
      const gelatoContract = new web3RpcInstance.eth.Contract(gelatoOpsAbi, opsAddress);
      const txData = gelatoContract.methods.cancelTask(taskId).encodeABI();
      return { to: opsAddress, gas: 2250000, gasPrice: 2 * 10 ** 11, data: txData };
    };

    const createAndSubmitTaskEventHandler = async ({ data }) => {
      const { operation: operations, accountId, accountAddress } = data;
      const tokenMap = new Map();
      const taskUpdateArr = [];
      const createTaskArr = [];
      // setup multicall
      for (const operation of operations) {
        const {
          details: { networkId, superToken, token, to },
        } = operation;
        logger.info(`Submitted task for accountId ${accountId} receiver ${to} networkId ${networkId}`);
        tokenMap.set(token.address, { superToken, networkId, to });
      }
      for (const [tokenAddress, { superToken, networkId, to }] of tokenMap) {
        // Do bulkUpdate and bulkCreate
        const gelatoTaskRecord = await findTask({ sender: accountId, tokenAddress });
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        let taskId = await getGelatoTaskId({
          web3RpcInstance,
          networkId,
          superTokenAddress: superToken.address,
          underlyingTokenAddress: tokenAddress,
          accountAddress,
        });
        const isTaskRunning = await checkTaskIsRunning({ web3RpcInstance, networkId, taskId });
        if (!gelatoTaskRecord) {
          if (!isTaskRunning) {
            const txData = _formCreateTaskTxData({
              web3RpcInstance,
              networkId,
              superTokenAddress: superToken.address,
              underlyingTokenAddress: tokenAddress,
              accountAddress,
            });
            const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(txData, config.gelato.privateKey);
            const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
            const { transactionHash } = transaction;
            const response = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
            taskId = response?.logs?.[1]?.topics[1];
            createTaskArr.push({ sender: accountId, tokenAddress, taskId });
          }
        } else if (gelatoTaskRecord && !gelatoTaskRecord.isActive) {
          if (!isTaskRunning) {
            const txData = _formCreateTaskTxData({
              web3RpcInstance,
              networkId,
              superTokenAddress: superToken.address,
              underlyingTokenAddress: tokenAddress,
              accountAddress,
            });
            const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(txData, config.gelato.privateKey);
            const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
            const { transactionHash } = transaction;
            const response = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
            taskId = response?.logs?.[1]?.topics[1];
            taskUpdateArr.push({ gelatoTaskId: gelatoTaskRecord.id, sender: accountId, tokenAddress, taskId, isActive: true });
          }
        } else {
          logger.info(`Task already exist accountId ${accountId} receiver ${to} networkId ${networkId}`);
          continue;
        }
      }
      taskUpdateArr.length > 0 && gelatoTaskRepository.bulkUpdate(taskUpdateArr);
      createTaskArr.length > 0 && gelatoTaskRepository.bulkCreate(createTaskArr);
    };

    const deleteTaskEventHandler = async ({ data }) => {
      const { streamPayoutUtilService } = container.cradle;
      const { tasks } = data;
      const tokenMap = new Map();
      const updatedTaskIds = [];
      // setup multicall
      for (const { networkId, sender, accountAddress, superTokenAddress, tokenAddress } of tasks) {
        tokenMap.set(tokenAddress, { networkId, sender, accountAddress, superTokenAddress });
      }
      for (const [tokenAddress, { networkId, sender, accountAddress, superTokenAddress }] of tokenMap) {
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        // check stream exist or not
        const accountFlow = await streamPayoutUtilService.getAccountFlow({ networkId, accountAddress, superTokenAddress });
        let isStreamActive = false;
        accountFlow && (isStreamActive = accountFlow.deposit > 0);

        if (!isStreamActive) {
          const task = await gelatoTaskRepository.findBy(['taskId'], { sender, tokenAddress });
          if (!task) {
            logger.info(`Task not found in coinshift database`);
            return;
          }
          const { taskId } = task;
          const txData = _formDeleteTaskTxData({ web3RpcInstance, taskId, networkId });
          const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(txData, config.gelato.privateKey);
          const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
          const { transactionHash } = transaction;
          logger.info(
            `Cancelled task for transaction hash ${transactionHash} account address ${accountAddress} for networkId ${networkId} for task for taskId :: ${taskId}`
          );
          updatedTaskIds.push(taskId);
        } else {
          logger.info(`Stream is not active for account address ${accountAddress} and networkId ${networkId}`);
        }
      }
      updatedTaskIds.length > 0 && (await gelatoTaskRepository.update({ isActive: false }, { taskId: updatedTaskIds }));
    };

    const createAndSubmitTask = async (data) => {
      await eventService.publishAppEvent(events.GELATO.CREATE, data);
    };

    const topUpEventHandler = async ({ data }) => {
      const { id, topUpAmount, networkId } = data;
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const { strollerSmartContractAddress } = STREAMING[networkId];
      const strollerManagerContract = new web3RpcInstance.eth.Contract(strollerManager, strollerSmartContractAddress);
      const result = await strollerManagerContract.methods.getTopUpByIndex(id).call();
      if (result && result.length) {
        // eslint-disable-next-line no-unused-vars
        const [accountAddress, superTokenAddress, strategy, underlyingTokenAddress] = result;
        const superTokenObj = await superTokenService.getSuperTokenByUnderlyingAddressAndNetworkId({
          networkId,
          tokenAddress: underlyingTokenAddress,
        });
        // check stream exist or not
        if (superTokenObj) {
          const { decimal, symbol, network_token: underlyingToken } = superTokenObj;
          const finalTopUpAmount = parseFloat(topUpAmount) / 10 ** decimal;
          logger.info(`Publishing event to notify account ${accountAddress} with topup amount ${finalTopUpAmount}`);
          await eventService.publishAppEvent([events.NOTIFICATION.TOP_UP.GELATO_TOP_UP], {
            notificationType: notifications.NOTIFICATION_TYPES.PUSH,
            accountAddress,
            amount: bigNumber.wrap(finalTopUpAmount).toFixed(2),
            superToken: {
              decimal,
              symbol,
            },
            underlyingToken,
          });
        }
      }
    };

    const checkTaskIsRunningOnCoinshift = async (whereClause) => {
      const tasks = await gelatoTaskRepository.findAllBy(['taskId', 'sender', 'tokenAddress'], { [Op.or]: whereClause });
      const taskMap = new Map();
      for (let task of tasks) {
        task = task.get({ plain: true });
        taskMap.set(`${task.sender}-${task.tokenAddress}`, true);
      }
      return taskMap;
    };

    return {
      createAndSubmitTask,
      createAndSubmitTaskEventHandler: eventService.subscribeToAppEvent([events.GELATO.CREATE], createAndSubmitTaskEventHandler),
      deleteTaskEventHandler: eventService.subscribeToAppEvent([events.GELATO.DELETE], deleteTaskEventHandler),
      topUpEventHandler: eventService.subscribeToAppEvent([events.GELATO.TOP_UP], topUpEventHandler),
      getGelatoTaskId,
      checkTaskIsRunning,
      checkTaskIsRunningOnCoinshift,
    };
  }
);
