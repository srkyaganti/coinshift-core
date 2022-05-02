const { sequelize, services, logger, infra, config, gnosisAssets } = require('test/factory');
const { web3 } = require('../../factory');

describe('Safe Creation', () => {
  it('Create safe Web3 CallData', async () => {
    // use this safe address : rin:0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df
    const userAccountOrganisationService = services('userAccountOrganisationService');
    const userService = services('userService');
    const organisationRepository = services('organisationRepository');
    const owner1WalletAddress = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
    const owner1PrivateKey = 'REDACTED';
    const userInfo = await userService.findUserByWalletAddress(owner1WalletAddress);
    const org = await organisationRepository.findBy(['id'], {});
    const callData = await userAccountOrganisationService.createCallData({
      body: {
        source: 'GNOSIS',
        accounts: [{ networkId: 4, owners: [{ walletAddress: owner1WalletAddress, name: 'Kamlesh' }], threshold: 1 }],
      },
      userId: userInfo.id,
      walletAddress: userInfo.walletAddress,
      organisationId: org.id,
    });
    const callDataItem = callData[0];
    // print callData and check
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      {
        to: gnosisAssets.latest.proxyFactory.networkAddresses[4],
        gas: 2250000,
        data: callDataItem.defaultSigningStrategy.defaultAction.calldata,
        gasPrice: 2 * 10 ** 9,
        value: 0,
      },
      owner1PrivateKey
    );
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    logger.info(`Transaction Hash :: ${JSON.stringify(transaction)}`);
  });

  it('Create Safe', async () => {
    const userAccountOrganisationService = services('userAccountOrganisationService');
    const transactionHashService = services('transactionHashService');
    const userService = services('userService');
    const organisationService = services('organisationService');
    const accountRepository = services('accountRepository');
    const walletAddress = '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f';
    const networkId = 4;
    const owner1PrivateKey = 'REDACTED';

    const usersCreated = await userService.findUserByWalletAddress(walletAddress);
    const adminUserId = usersCreated?.id;
    const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
    const organisation = organisationArr[0];
    const callDataResponse = await userAccountOrganisationService.createCallData({
      body: {
        source: 'GNOSIS',
        accounts: [
          {
            networkId,
            owners: [
              { walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9' },
              { walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f' },
            ],
            threshold: 1,
          },
        ],
      },
      userId: adminUserId,
      walletAddress,
      organisationId: organisation.id,
    });
    console.log('callDataResponse :: ', JSON.stringify(callDataResponse));
    const callData = callDataResponse[0].defaultSigningStrategy.defaultAction.calldata;
    const { entityId } = callDataResponse[0];
    await accountRepository.update({ createdBy: adminUserId }, entityId);
    const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
      {
        to: gnosisAssets.latest.proxyFactory.networkAddresses[networkId],
        gas: 2250000,
        data: callData,
        gasPrice: 2 * 10 ** 11,
        value: 0,
      },
      owner1PrivateKey
    );
    const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    const { transactionHash } = transaction;
    await transactionHashService.captureTransactionAccountAddress({ data: { transactionHash, entityId, walletAddress } });
    logger.info(`signedTransaction :: ${JSON.stringify(signedTransaction)}`);
  });
});
