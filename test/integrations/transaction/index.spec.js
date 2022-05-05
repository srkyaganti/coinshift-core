const { sequelize, services, logger, infra, config } = require('test/factory');

describe('Core Transfer Flow', () => {
  const generateSign = (web3, transactionData, privateKey) => {
    const web3signature = web3.sign(transactionData, privateKey);
    const { signature } = web3signature;
    let sigV = parseInt(signature.slice(-2), 16);
    (sigV === 0 || sigV === 1) && (sigV += 31);
    (sigV === 27 || sigV === 28) && (sigV += 4);
    const finalSignature = signature.slice(0, -2) + sigV.toString(16);
    return finalSignature;
  };

  const truncateData = async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    const transactionModel = sequelize.models.transaction;
    const transactionUserActionModel = sequelize.models.transaction_user_action;
    const transactionOperationModel = sequelize.models.transaction_operation;
    const transactionHashLogModel = sequelize.models.transaction_hash_log;
    await transactionModel.destroy({ truncate: true });
    await transactionUserActionModel.destroy({ truncate: true });
    await transactionOperationModel.destroy({ truncate: true });
    await transactionHashLogModel.destroy({ truncate: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
  };

  it('Create Proposal Eip712', async () => {
    await truncateData();
    const web3 = infra('web3');
    const accountRepository = services('accountRepository');
    const organisationRepository = services('organisationRepository');
    const userService = services('userService');
    const transactionService = services('transactionService');
    const transactionProposalService = services('transactionProposalService');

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
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
    }
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        isProposal: true,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            groupId: '11-12123',
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
        transactionType: 'MASS_PAYOUT',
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
    const { transactionId } = await transactionService.createTransaction(transactionRequestBody);
    // metamask discard
    await transactionProposalService.createProposalUserAction({
      transactionId,
      body: { action: 'PROPOSAL_APPROVE', notes: 'Yaaay', accountId },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // const owner1Signature = web3.sign(signingData.defaultSigningStrategy.APPROVE.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const { signingData } = await transactionProposalService.createProposalUserAction({
      transactionId,
      body: { action: 'PROPOSAL_APPROVE', notes: 'Yaaay', accountId },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    const owner1Signature = web3.eipSign(signingData.eip712SigningStrategy.APPROVE[1].data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
  });

  it('Create Proposal Simple Sign', async () => {
    await truncateData();
    const web3 = infra('web3');
    const accountRepository = services('accountRepository');
    const organisationRepository = services('organisationRepository');
    const userService = services('userService');
    const transactionService = services('transactionService');
    const transactionProposalService = services('transactionProposalService');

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
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
    }
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        isProposal: true,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            groupId: '11-12123',
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
        transactionType: 'MASS_PAYOUT',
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
    const { transactionId } = await transactionService.createTransaction(transactionRequestBody);
    // metamask discard
    await transactionProposalService.createProposalUserAction({
      transactionId,
      body: { action: 'PROPOSAL_APPROVE', notes: 'Yaaay', accountId },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // const owner1Signature = web3.sign(signingData.defaultSigningStrategy.APPROVE.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const { signingData } = await transactionProposalService.createProposalUserAction({
      transactionId,
      body: { action: 'PROPOSAL_APPROVE', notes: 'Yaaay', accountId },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    const owner1Signature = web3.sign(signingData.defaultSigningStrategy.APPROVE.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
  });

  it('Auto Approved ', async () => {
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
    const networkId = 4;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user2Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            groupId: '11-12123',
            type: 'ERC20_OUTGOING',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
        transactionType: 'MASS_PAYOUT',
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
      body: { action: 'APPROVE', signature: owner1Signature.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    const owner2Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner2.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature.signature },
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
      { to, gas: gasLimit, data: calldata, gasPrice: 2 * 10 ** 9, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const startBlockNumber = await web3RpcInstance.eth.getBlockNumber();
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash, startBlockNumber },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    // backend
    logger.info(`transaction :: ${transactionHash}`);
  });

  const resolvingPromise = (time) =>
    new Promise((resolve) => {
      setTimeout(() => resolve('promise resolved'), time);
    });

  it('Auto Approved with low gas Fee', async () => {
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
    const networkId = 4;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            groupId: '11-12123',
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
        transactionType: 'MASS_PAYOUT',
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

    // first owner approve
    let owner1Signature = web3.sign(defaultSigningStrategy.APPROVE.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    owner1Signature = web3.sign(defaultSigningStrategy.REJECT.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    // second owner approve
    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

    const nonce = await web3RpcInstance.eth.getTransactionCount(owner2.walletAddress, 'pending');
    logger.info(`Nonce :: ${nonce}`);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit, data: calldata, gasPrice: 2 * 10 ** 8, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const startBlockNumber = await web3RpcInstance.eth.getBlockNumber();
    logger.info(`startBlockNumber :: ${startBlockNumber}`);
    web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    await resolvingPromise(300000);
    const { transactionHash } = signedTransaction;
    logger.info(`transactionHash :: ${transactionHash}`);

    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash, startBlockNumber },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
    const secondSignedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit, data: calldata, gasPrice: 2 * 10 ** 10, value: 0 },
      owner2.privateKey
    );
    logger.info(`secondSignedTransaction :: ${JSON.stringify(secondSignedTransaction)}`);
    await web3RpcInstance.eth.sendSignedTransaction(secondSignedTransaction.rawTransaction);
    // await resolvingPromise(5000);
    const { transactionHash: secondTransactionHash } = secondSignedTransaction;
    logger.info(`secondTransactionHash :: ${secondTransactionHash}`);
  });

  it('2 approve and then execute ', async () => {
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

    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {});
    const organisationObj = await organisationRepository.findAllBy(['id'], {});
    const walletAddresses = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    let user1Id;
    let user2Id;
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
      walletAddress.walletAddress === owner2.walletAddress && (user2Id = walletAddress.id);
    }
    const networkId = 4;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [{ type: 'TRANSFER', to: owner1.walletAddress, amount: 100, tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8` }],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    // first owner approve
    const owner1Signature = generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const owner2Signature = generateSign(web3, defaultSigningStrategy.APPROVE.data, owner2.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit, data: calldata, gasPrice: 2 * 10 ** 11, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    // backend
    logger.info(`transaction :: ${transactionHash}`);

    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });
  });

  it('Reject execute ', async () => {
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

    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {});
    const organisationObj = await organisationRepository.findAllBy(['id'], {});
    const walletAddresses = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    let user1Id;
    let user2Id;
    for (const walletAddress of walletAddresses) {
      walletAddress.walletAddress === owner1.walletAddress && (user1Id = walletAddress.id);
      walletAddress.walletAddress === owner2.walletAddress && (user2Id = walletAddress.id);
    }
    const networkId = 4;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [{ type: 'TRANSFER', to: owner1.walletAddress, amount: 100, tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8` }],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    // first owner approve
    const owner1Signature = web3.sign(defaultSigningStrategy.REJECT.data, owner1.privateKey); // generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'REJECT', signature: owner1Signature.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.REJECT_EXECUTE;
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to, gas: gasLimit, data: calldata, gasPrice: 2 * 10 ** 11, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'REJECT_EXECUTE', transactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    // backend
    logger.info(`transaction :: ${transactionHash}`);
  });

  it('Eip 712 transaction Approved ', async () => {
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
    const networkId = 4;
    const { id: accountId } = accountObj[0];
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user2Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          {
            groupId: '11-12123',
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
        transactionType: 'MASS_PAYOUT',
        feMetaData: { groups: { '11-12123': 'batch-1', '11-123123': 'batch-1', '124-12318': 'batch-1' } },
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { eip712SigningStrategy } = signingData;
    // first owner approve
    const owner1Signature = web3.eipSign(eip712SigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });
    // second owner approve
    const owner2Signature = web3.eipSign(eip712SigningStrategy.APPROVE.data, owner2.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature },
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
      { to, gas: gasLimit, data: calldata, gasPrice: 2 * 10 ** 9, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
    const startBlockNumber = await web3RpcInstance.eth.getBlockNumber();
    const submittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(submittedTransaction)}`);
    const { transactionHash } = submittedTransaction;
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash, startBlockNumber },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    // backend
    logger.info(`transaction :: ${transactionHash}`);
  });
});
