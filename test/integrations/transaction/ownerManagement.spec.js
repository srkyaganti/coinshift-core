const { sequelize, services, logger, infra, config, gnosisAssets } = require('test/factory');

describe('Core Owner Management Flow', () => {
  const generateSign = (web3, transactionData, privateKey) => {
    const web3signature = web3.sign(transactionData, privateKey);
    const { signature } = web3signature;
    let sigV = parseInt(signature.slice(-2), 16);
    (sigV === 0 || sigV === 1) && (sigV += 31);
    (sigV === 27 || sigV === 28) && (sigV += 4);
    return signature.slice(0, -2) + sigV.toString(16);
  };

  /* eslint-disable-next-line */
  const delay = async (time) => new Promise(() => setTimeout(() => {}, time));

  const truncateData = async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    const transactionModel = sequelize.models.transaction;
    const transactionUserActionModel = sequelize.models.transaction_user_action;
    const transactionOperationModel = sequelize.models.transaction_operation;
    await transactionModel.destroy({ truncate: true });
    await transactionUserActionModel.destroy({ truncate: true });
    await transactionOperationModel.destroy({ truncate: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
  };

  it('Add Owner', async () => {
    await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    const safeAddress = `0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df`;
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

    const owner3 = {
      walletAddress: '0x52691206116B9B8869c6CD90391eabDB582C98a4',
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
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    // add owner
    const addOwnerTransactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [{ type: 'ADD_OWNER', owner: owner3.walletAddress, threshold: 2 }],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(addOwnerTransactionRequestBody);
    const { defaultSigningStrategy } = signingData;
    // first owner approve
    const owner1Signature = generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE', signature: owner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });

    // second owner approve
    const transaction = await transactionService.getTransactionDetails({
      transactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const { to, gasLimit, calldata } = transaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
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
      body: { signingType: 'simpleSign', action: 'APPROVE_EXECUTE', transactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    logger.info(`addOwner transaction hash :: ${transactionHash}`);
    // end of add owner

    // const safeContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);

    // const [newOwners, newThreshold] = await Promise.all([safeContract.methods.getOwners().call(), safeContract.methods.getThreshold().call()]);
    // logger.info(`addOwnersResult :: owners :: ${newOwners.join(', ')}, threshold :: ${newThreshold}`);
  });

  it('Remove owner', async () => {
    await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    // const safeAddress = `0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df`;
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

    const owner3 = {
      walletAddress: '0x52691206116B9B8869c6CD90391eabDB582C98a4',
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
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    // remove owner
    const removeOwnerTransactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [{ type: 'REMOVE_OWNER', owner: owner3.walletAddress, threshold: 2 }],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId: removeOwnerTransactionId, signingData: removeOwnerSigningData } = await transactionService.createTransaction(
      removeOwnerTransactionRequestBody
    );
    const { defaultSigningStrategy: removeOwnerDefaultSigningStrategy } = removeOwnerSigningData;

    // first owner approve
    // const removeOwnerOwner1Signature = generateSign(web3, removeOwnerDefaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const removeOwnerOwner1 = web3.sign(removeOwnerDefaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId: removeOwnerTransactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE', signature: removeOwnerOwner1.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });

    // second owner approve
    const removeOwnerTransaction = await transactionService.getTransactionDetails({
      transactionId: removeOwnerTransactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const {
      to: removeOwnerTo,
      gasLimit: removeOwnerGasLimit,
      calldata: removeOwnerCalldata,
    } = removeOwnerTransaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const removeOnwerSignedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to: removeOwnerTo, gas: removeOwnerGasLimit, data: removeOwnerCalldata, gasPrice: 2 * 10 ** 11, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(removeOnwerSignedTransaction)}`);
    const removeOwnerSubmittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(removeOnwerSignedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(removeOwnerSubmittedTransaction)}`);
    const { transactionHash: removeOwnerTransactionHash } = removeOwnerSubmittedTransaction;
    await transactionService.captureUserAction({
      transactionId: removeOwnerTransactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE_EXECUTE', transactionHash: removeOwnerTransactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    logger.info(`remove transaction hash :: ${removeOwnerTransactionHash}`);
    // end of remove owner
    // const [removeOwners, removedThreshold] = await Promise.all([safeContract.methods.getOwners().call(), safeContract.methods.getThreshold().call()]);
    // logger.info(`removeOwnersResult :: owners :: ${removeOwners.join(', ')}, threshold :: ${removedThreshold}`);
    // end of verify threshold and owners after add owners
  });

  it('Replace owner', async () => {
    await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    // const safeAddress = `0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df`;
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
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    // replace owner
    const removeOwnerTransactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [
          { type: 'REPLACE_OWNER', oldOwner: '0x52691206116B9B8869c6CD90391eabDB582C98a4', newOwner: '0xE1DA1226312149549cc306c3C8A34937eeEdA41B' },
        ],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId: removeOwnerTransactionId, signingData: removeOwnerSigningData } = await transactionService.createTransaction(
      removeOwnerTransactionRequestBody
    );
    const { defaultSigningStrategy: removeOwnerDefaultSigningStrategy } = removeOwnerSigningData;

    // first owner approve
    // const removeOwnerOwner1Signature = generateSign(web3, removeOwnerDefaultSigningStrategy.APPROVE.data, owner1.privateKey);
    const removeOwnerOwner1 = web3.sign(removeOwnerDefaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId: removeOwnerTransactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE', signature: removeOwnerOwner1.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });

    // second owner approve
    const removeOwnerTransaction = await transactionService.getTransactionDetails({
      transactionId: removeOwnerTransactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const {
      to: removeOwnerTo,
      gasLimit: removeOwnerGasLimit,
      calldata: removeOwnerCalldata,
    } = removeOwnerTransaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const removeOnwerSignedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to: removeOwnerTo, gas: removeOwnerGasLimit, data: removeOwnerCalldata, gasPrice: 2 * 10 ** 11, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(removeOnwerSignedTransaction)}`);
    const removeOwnerSubmittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(removeOnwerSignedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(removeOwnerSubmittedTransaction)}`);
    const { transactionHash: removeOwnerTransactionHash } = removeOwnerSubmittedTransaction;
    await transactionService.captureUserAction({
      transactionId: removeOwnerTransactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE_EXECUTE', transactionHash: removeOwnerTransactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    logger.info(`replace transaction hash :: ${removeOwnerTransactionHash}`);
    // end of remove owner
  });

  it('Change Threshold', async () => {
    await truncateData();
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    // const safeAddress = `0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df`;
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
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    // replace owner
    const removeOwnerTransactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        operations: [{ type: 'CHANGE_THRESHOLD', threshold: 1 }],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId: removeOwnerTransactionId, signingData: removeOwnerSigningData } = await transactionService.createTransaction(
      removeOwnerTransactionRequestBody
    );
    const { defaultSigningStrategy: removeOwnerDefaultSigningStrategy } = removeOwnerSigningData;

    // first owner approve
    const removeOwnerOwner1Signature = generateSign(web3, removeOwnerDefaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId: removeOwnerTransactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE', signature: removeOwnerOwner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress, organisation: { id: organisationId } },
    });

    // second owner approve
    const removeOwnerTransaction = await transactionService.getTransactionDetails({
      transactionId: removeOwnerTransactionId,
      user: { walletAddress: owner2.walletAddress, id: user2Id, organisation: { id: organisationId } },
    });
    const {
      to: removeOwnerTo,
      gasLimit: removeOwnerGasLimit,
      calldata: removeOwnerCalldata,
    } = removeOwnerTransaction.signingData.defaultSigningStrategy.APPROVE_EXECUTE;
    const removeOnwerSignedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { to: removeOwnerTo, gas: removeOwnerGasLimit, data: removeOwnerCalldata, gasPrice: 2 * 10 ** 11, value: 0 },
      owner2.privateKey
    );
    logger.info(`signedTransaction :: ${JSON.stringify(removeOnwerSignedTransaction)}`);
    const removeOwnerSubmittedTransaction = await web3RpcInstance.eth.sendSignedTransaction(removeOnwerSignedTransaction.rawTransaction);
    logger.info(`submittedTransaction :: ${JSON.stringify(removeOwnerSubmittedTransaction)}`);
    const { transactionHash: removeOwnerTransactionHash } = removeOwnerSubmittedTransaction;
    await transactionService.captureUserAction({
      transactionId: removeOwnerTransactionId,
      body: { signingType: 'simpleSign', action: 'APPROVE_EXECUTE', transactionHash: removeOwnerTransactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress, organisation: { id: organisationId } },
    });

    logger.info(`change threshold transaction hash :: ${removeOwnerTransactionHash}`);
    // end of remove owner
  });
});
