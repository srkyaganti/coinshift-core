const { services, repositories, utils } = require('../factory');

describe('V1 Migration', () => {
  describe('Without Encryption', () => {
    const safeAddress = '0x5970892478aC8987B7069819eE307D0C255528cc';
    const user = {
      privateKey: 'REDACTED',
      walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f',
    };

    const encryptionKey = 'd1aed6b9c8c3a102323c21b83ca047840db5a6d4747dbb4d2568811fd39fabe9';

    it('Transaction Sync Job Test case without signature without encryption', async () => {
      const v1TransactionMigrationService = services('v1TransactionMigrationService');
      const organisationService = services('organisationService');
      const accountRepository = repositories('accountRepository');

      const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
      const organisationObj = organisationArr[0];
      const accountArr = await accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], { accountAddress: safeAddress });
      const accountObj = accountArr[0].get({ plain: true });
      await (
        await v1TransactionMigrationService.syncTransactionEventHandler
      )({
        data: {
          encryptionKey,
          account: accountObj,
          networkId: accountObj.networkId,
          user: { organisation: organisationObj },
          migrationId: utils.getUUID(),
        },
      });
    });

    it('Contact Sync Job Test case without signature', async () => {
      const v1ContactMigrationService = services('v1ContactMigrationService');
      const organisationService = services('organisationService');
      const accountRepository = repositories('accountRepository');

      const organisationArr = await organisationService.findAllOrgByName(['COINSHIFT']);
      const organisationObj = organisationArr[0];
      const accountArr = await accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], { accountAddress: safeAddress });
      const accountObj = accountArr[0].get({ plain: true });
      await (
        await v1ContactMigrationService.syncContactsEventHandler
      )({
        data: {
          encryptionKey,
          account: accountObj,
          networkId: accountObj.networkId,
          user: { organisation: organisationObj },
          migrationId: utils.getUUID(),
        },
      });
    });
  });
});
