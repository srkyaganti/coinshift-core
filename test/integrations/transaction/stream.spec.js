const { sequelize, services, logger, infra, config } = require('test/factory');

describe('Stream Core Transfer Flow', () => {
  const truncateData = async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    const transactionModel = sequelize.models.transaction;
    const transactionUserActionModel = sequelize.models.transaction_user_action;
    const transactionOperationModel = sequelize.models.transaction_operation;
    const transactionHashLogModel = sequelize.models.transaction_hash_log;
    const streamPayoutModel = sequelize.models.stream_payout;
    await transactionModel.destroy({ truncate: true });
    await transactionUserActionModel.destroy({ truncate: true });
    await transactionOperationModel.destroy({ truncate: true });
    await transactionHashLogModel.destroy({ truncate: true });
    await streamPayoutModel.destroy({ truncate: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
  };

  it('Auto Approved start flow', async () => {
    await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    const accountRepository = services('accountRepository');
    const organisationRepository = services('organisationRepository');
    const userService = services('userService');
    const transactionService = services('transactionService');
    const web3 = infra('web3');

    const owner1 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };

    const owner2 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };

    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], { accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df' });
    const organisationObj = await organisationRepository.findAllBy(['id'], {});
    const walletAddresses = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    let user1Id;
    let user2Id;
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
      walletAddress.walletAddress === owner2.walletAddress && (user2Id = walletAddress.id);
    }
    const networkId = 137;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user2Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            type: 'SUPER_TOKEN_OUTGOING_STREAM',
            to: owner1.walletAddress,
            amount: 1,
            flowRate: parseInt((1 / (30 * 24 * 60 * 60)) * 10 ** 18, 10),
            interval: 'month',
            tokenAddress: '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7',
          },
        ],
        notes: 'test notes',
        transactionType: 'STREAM_PAYOUT',
        feMetaData: { groups: { '11-12123': 'batch-1', '11-123123': 'batch-1', '124-12318': 'batch-1' } },
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    // first owner approve
    const owner1Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature, signingType: 'simpleSign' },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    const owner2Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner2.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature.signature, signingType: 'simpleSign' },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
    // second owner execute
    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit * 10, data: calldata, gasPrice: 2 * 10 ** 9, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const startBlockNumber = await web3RpcInstance.eth.getBlockNumber();
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash, startBlockNumber, signingType: 'simpleSign' },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    // backend
    logger.info(`transaction :: ${transactionHash}`);
  });

  it('Auto Approved stop flow', async () => {
    await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    const accountRepository = services('accountRepository');
    const organisationRepository = services('organisationRepository');
    const userService = services('userService');
    const transactionService = services('transactionService');
    const web3 = infra('web3');
    const owner1 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const owner2 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {
      accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
    });
    const organisationObj = await organisationRepository.findAllBy(['id'], {});
    const walletAddresses = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    let user1Id;
    let user2Id;
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
      walletAddress.walletAddress === owner2.walletAddress && (user2Id = walletAddress.id);
    }
    const networkId = 137;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            type: 'SUPER_TOKEN_STOP_STREAM',
            to: owner1.walletAddress,
            tokenAddress: '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7',
          },
        ],
        notes: 'test notes',
        transactionType: 'STREAM_PAYOUT',
        feMetaData: {
          groups: {
            '11-12123': 'batch-1',
            '11-123123': 'batch-1',
            '124-12318': 'batch-1',
          },
        },
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    const owner1Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    // first owner approve
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature, signingType: 'simpleSign' },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    const owner2Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner2.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature.signature, signingType: 'simpleSign' },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
    // get tx details
    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit * 20, data: calldata, gasPrice: 2 * 10 ** 9, value: 0 },
      owner2.privateKey
    );
    logger.info(`secondSignedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);

    const { transactionHash } = submittedTransaction;
    logger.info(`transactionHash :: ${transactionHash}`);

    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash, signingType: 'simpleSign' },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
  });

  it('Auto Approved update flow', async () => {
    // await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    const accountRepository = services('accountRepository');
    const organisationRepository = services('organisationRepository');
    const userService = services('userService');
    const transactionService = services('transactionService');
    const web3 = infra('web3');
    const owner1 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const owner2 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {
      accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df',
    });
    const organisationObj = await organisationRepository.findAllBy(['id'], {});
    const walletAddresses = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    let user1Id;
    let user2Id;
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
      walletAddress.walletAddress === owner2.walletAddress && (user2Id = walletAddress.id);
    }
    const networkId = 137;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];
    const amount = 2;
    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            type: 'SUPER_TOKEN_UPDATE_STREAM',
            to: owner1.walletAddress,
            amount,
            flowRate: parseInt((amount / (30 * 24 * 60 * 60)) * 10 ** 18, 10),
            interval: 'month',
            tokenAddress: '0x15F0Ca26781C3852f8166eD2ebce5D18265cceb7',
          },
        ],
        notes: 'test notes',
        transactionType: 'STREAM_PAYOUT',
        feMetaData: {
          groups: {
            '11-12123': 'batch-1',
            '11-123123': 'batch-1',
            '124-12318': 'batch-1',
          },
        },
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    const owner1Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    // first owner approve
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature, signingType: 'simpleSign' },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    const owner2Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner2.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature.signature, signingType: 'simpleSign' },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
    // get tx details
    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit * 20, data: calldata, gasPrice: 2 * 10 ** 9, value: 0 },
      owner2.privateKey
    );
    logger.info(`secondSignedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);

    const { transactionHash } = submittedTransaction;
    logger.info(`transactionHash :: ${transactionHash}`);

    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash, signingType: 'simpleSign' },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
  });
});
