const { services, logger, infra, config } = require('test/factory');

describe('GnosisService', () => {
  // all addresses are for rinkeby network

  it('Transfer flow ', async () => {
    const gnosisService = services('gnosisService');
    const transactionService = services('transactionService');
    const web3 = infra('web3');
    const transactionRequestBody = {
      user: { id: '417eb1c3-6c07-41b1-8f67-77bce7d68939', organisation: { id: '8f942949-a060-4ce9-ac6d-f2bb632625d3' } },
      body: {
        accountId: '358356df-b0a8-4b48-91ff-e39b081abc44',
        origin: 'COINSHIFT_CORE',
        transactionType: 'TRANSFER',
        transactionBody: { threshold: 2, to: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9' },
      },
    };
    const owner1 = {
      privateKey: '2a43430e853717b60f996cfc5fd565e9c67fcf77394c783f92f244bb4495c41c',
      walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
    };
    const owner2 = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };
    const networkId = 4;
    const safeAddress = '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324'; // TODO: fill this :: Vikram

    const operations = [
      {
        type: 'TRANSFER',
        to: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
        transferAmount: 1,
        token: { address: '0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8', decimals: 18 },
      },
    ];
    // backend - create transaction whole metadata and signindata
    const transactionId = await transactionService.createTransaction(transactionRequestBody);
    // introduce in the transaction layer itself.
    const encodedData = await gnosisService.encodeTransactionActionsSignatureData({ safeAddress, networkId, operations });
    const { defaultSigningStrategy } = encodedData;
    const owner1Signature = web3.sign(defaultSigningStrategy.defaultAction.data, owner1.privateKey);
    // first owner approve
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner1Signature.signature },
      loggedInUser: { id: '417eb1c3-6c07-41b1-8f67-77bce7d68939', walletAddress: owner1.walletAddress },
    });
    // second owner approve
    const owner2Signature = web3.sign(defaultSigningStrategy.defaultAction.data, owner2.privateKey);
    await transactionService.captureUserAction({
      transactionId,
      body: { action: 'APPROVE', signature: owner2Signature.signature },
      loggedInUser: { id: '926f641e-7b14-4aea-a542-7651edead75b', walletAddress: owner2.walletAddress },
    });
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    // frontend
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      { gas: encodedData.metadata.input.gasPrice, ...encodedData.metadata.input },
      owner2.privateKey
    );
    console.log(signedTransaction);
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
