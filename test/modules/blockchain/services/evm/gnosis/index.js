const { services, logger, infra, config } = require('test/factory');

describe('GnosisService', () => {
  // all addresses are for rinkeby network

  it('Transfer flow ', async () => {
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    const gnosisService = services('gnosisService');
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
    const walletAddress = await userService.findUserByWalletAddresses([owner1.walletAddress, owner2.walletAddress]);
    const [user1Id, user2Id] = [walletAddress[0].id, walletAddress[1].id];
    const networkId = 4;
    const { id: accountId } = accountObj[0]; // TODO: fill this :: Vikram
    const { id: organisationId } = organisationObj[0];

    const transactionRequestBody = {
      user: { id: user1Id, organisation: { id: organisationId } },
      body: {
        accountId,
        origin: 'COINSHIFT_CORE',
        transactionType: 'TRANSFER',
        transactionBody: { threshold: 2, to: owner1.walletAddress, amount: 1, tokenAddress: '0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8' },
      },
    };
    // backend - create transaction whole metadata and signindata
    const { transactionId, web3WalletInteraction } = await transactionService.createTransaction(transactionRequestBody);
    const { defaultSigningStrategy, metadata } = web3WalletInteraction;
    // first owner approve
    const owner1Signature = web3.sign(defaultSigningStrategy.defaultAction.data, owner1.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature },
      loggedInUser: { id: user1Id, walletAddress: owner1.walletAddress },
    });
    // second owner approve
    const owner2Signature = web3.sign(defaultSigningStrategy.defaultAction.data, owner2.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature.signature },
      loggedInUser: { id: user2Id, walletAddress: owner2.walletAddress },
    });
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    // frontend
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { gas: metadata.input.gasPrice, ...metadata.input },
      owner2.privateKey
    );
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    // backend
    logger.info(`transaction :: ${transactionHash}`);
    // TODO: verify metadata,

    // TODO:
    // 1. have a safe with 2 owner
    // 2. sign the result.defaultSigningStrategy.defaultAction from owner1 -- meaning approving the txn and creating the signature
    // 3. call the tnx user action with the signature
    // 4. in the get txn details API, if threshold exceeds, call gnosisService.encodeExecTransactionCallData and save it
    // 5. owner2 should execute the txn (signTransaction & sendSignedTransaction) with encodeExecTransactionCallData response
    // 6. send the txn hash to backend
    // 7. log the response from backend transaction receipt
    // 8. verify if the transfer is made on etherscan/via logs
  });
});
