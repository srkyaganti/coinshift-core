const { services, logger, infra, config, repositories } = require('test/factory');

describe('Web2 & Web3 Transfer Flow', () => {
  // all addresses are for rinkeby network

  const generateSign = (web3, transactionData, privateKey) => {
    const web3signature = web3.sign(transactionData, privateKey);
    const { signature } = web3signature;
    let sigV = parseInt(signature.slice(-2), 16);
    if (sigV === 0 || sigV === 1) {
      sigV += 31;
    }
    if (sigV === 27 || sigV === 28) {
      sigV += 4;
    }
    const finalSignature = signature.slice(0, -2) + sigV.toString(16);
    return finalSignature;
  };

  const truncateData = async () => {
    const transactionRepository = repositories('transactionRepository');
    const transactionUserActionRepository = repositories('transactionUserActionRepository');
    const transactionOperationRepository = repositories('transactionOperationRepository');
    await transactionRepository.destroy({ truncate: { cascade: false } });
    await transactionUserActionRepository.destroy({ truncate: { cascade: false } });
    await transactionOperationRepository.destroy({ truncate: { cascade: false } });
  };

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

    const accountObj = await accountRepository.findAllBy(['id', 'accountAddress'], {});
    const organisationObj = await organisationRepository.findAllBy(['id'], {});
    const walletAddresses = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    let user1Id;
    let user2Id;
    for (const walletAddress of walletAddresses) {
      if (walletAddress.walletAddress === owner1.walletAddress) {
        user1Id = walletAddress.id;
      }
      if (walletAddress.walletAddress === owner2.walletAddress) {
        user2Id = walletAddress.id;
      }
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
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    // first owner approve
    const owner1Signature = generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress },
    });
    // second owner approve
    const transaction = await transactionService.getTransactionDetails({ transactionId, user: { walletAddress: owner2.walletAddress, id: user2Id } });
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
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE_EXECUTE', transactionHash },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress },
    });

    // backend
    logger.info(`transaction :: ${transactionHash}`);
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
      if (walletAddress.walletAddress === owner1.walletAddress) {
        user1Id = walletAddress.id;
      }
      if (walletAddress.walletAddress === owner2.walletAddress) {
        user2Id = walletAddress.id;
      }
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
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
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
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress },
    });
    // second owner approve
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress },
    });

    const transaction = await transactionService.getTransactionDetails({ transactionId, user: { walletAddress: owner2.walletAddress, id: user2Id } });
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
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress },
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
      if (walletAddress.walletAddress === owner1.walletAddress) {
        user1Id = walletAddress.id;
      }
      if (walletAddress.walletAddress === owner2.walletAddress) {
        user2Id = walletAddress.id;
      }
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
            type: 'TRANSFER',
            to: owner1.walletAddress,
            amount: 100,
            tokenAddress: `0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8`,
          },
        ],
        notes: 'test notes',
      },
    };

    // backend - create transaction whole metadata and signindata
    const { transactionId, signingData } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy } = signingData;

    // first owner approve
    const owner1Signature = generateSign(web3, defaultSigningStrategy.APPROVE.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'REJECT', signature: owner1Signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress },
    });
    // second owner approve
    const transaction = await transactionService.getTransactionDetails({ transactionId, user: { walletAddress: owner2.walletAddress, id: user2Id } });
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
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress },
    });

    // backend
    logger.info(`transaction :: ${transactionHash}`);
  });
});
