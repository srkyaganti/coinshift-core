const { sequelize, services, logger, infra, config, gnosisAssets } = require('test/factory');
const { web3 } = require('../../factory');

describe('Safe Creation CallData', () => {
  it('Create safe ', async () => {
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
    console.log(`Transaction Hash :: ${JSON.stringify(transaction)}`);
  });
});
