const { difference, intersection } = require('ramda');
const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define(
  'v1MigrationService',
  ({
    logger,
    v1MigrationRepository,
    accountService,
    userAccountOrgUtilService,
    v1ApiService,
    constants: { RUNTIME_ERROR, V1_MIGRATION },
    CustomError,
    web3,
    organisationService,
    userService,
    transactionUtilService,
    v1MigrationUtilService,
    v1MigrationNotificationService,
    v1TransactionMigrationService,
    v1ContactMigrationService,
    lock,
  }) => {
    const SIGNIN_MESSAGE = 'I hereby sign and authorize.';

    const _getV2Safes = async ({ userOrgAccounts }) => {
      const v2Safes = [];
      for (const allAccount of userOrgAccounts) {
        allAccount?.account?.accountAddress && v2Safes.push(allAccount.account.accountAddress);
      }
      return v2Safes;
    };

    const _getImportedSafes = async ({ v1Safes, organisationId }) => {
      const migrations = await v1MigrationRepository.findAll(['accountId'], { organisationId, migrationStatus: V1_MIGRATION.STATUS.COMPLETED });
      const accountIds = migrations.map((migration) => migration.accountId);
      const accounts = await accountService.findAccountByAccountIds(accountIds);
      const importedSafes =
        accounts && accounts.filter((account) => v1Safes.includes(account.accountAddress)).map((account) => account.accountAddress);
      return importedSafes;
    };

    const _getAccountsNetwork = ({ userOrgAccounts }) => {
      const networkIds = [];
      for (const allAccount of userOrgAccounts) {
        allAccount?.account?.accountAddress && networkIds.push(allAccount.account.networkId);
      }
      return networkIds;
    };

    const getMigrationStatus = async ({ safeAddress, networkId }) => {
      let account = await accountService.findAccountBySafeAddressAndNetworkId({ safeAddress, networkId });
      if (!account) {
        logger.error(`Safe Address not exist`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Safe Address not exist`);
      }
      account = account.get({ plain: true });
      const { id: accountId } = account;
      const migration = await v1MigrationRepository.getMigrationStatus(['organisationId', 'migrationStatus'], { accountId });
      if (!migration) {
        return { status: V1_MIGRATION.STATUS.NOT_STARTED };
      }
      return { status: migration.migrationStatus };
    };

    const eligibleForMigration = async ({ user }) => {
      const {
        walletAddress,
        id: loggedInUserId,
        organisation: { id: organisationId },
      } = user;
      // get all networks from v2 for all safes of given user
      const userOrgAccounts = await userAccountOrgUtilService.getSignersByUserIdOrgId({ userId: loggedInUserId, organisationId });
      const networkIds = _getAccountsNetwork({ userOrgAccounts });
      const v1Safes = await v1ApiService.getV1Safes({ walletAddress, networkIds });
      const v2Safes = await _getV2Safes({ userOrgAccounts });
      const intersectionSafes = intersection(v2Safes, v1Safes);
      const dataImportedSafes = await _getImportedSafes({ v1Safes, organisationId });
      const safesNeedToBeImported = difference(intersectionSafes, dataImportedSafes);
      return { count: safesNeedToBeImported.length, safes: safesNeedToBeImported, canMigrate: safesNeedToBeImported.length > 0 };
    };

    const _startMigration = async ({ organisationId, account, user, v1MigrationObj, encryptionKey }) => {
      // notification
      const { id: loggedInUserId } = user;
      const { networkId } = account;
      await v1MigrationNotificationService.migrationStatusNotification({
        organisationId,
        userId: loggedInUserId,
        accountId: account.id,
        migrationStatus: V1_MIGRATION.STATUS.PENDING,
      });
      // sync transactions
      await v1TransactionMigrationService.syncTransaction({ account, networkId, user, migrationId: v1MigrationObj.id, encryptionKey });
      // sync contacts
      await v1ContactMigrationService.syncContacts({ account, networkId, user, migrationId: v1MigrationObj.id, encryptionKey });
    };

    const sync = async ({ user, accountId, signature }) => {
      const {
        walletAddress,
        id: loggedInUserId,
        organisation: { id: organisationId },
      } = user;

      let account = await accountService.findAccountByAccountId(accountId);
      if (!account) {
        logger.error(`AccountId doesnt exist`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `AccountId doesnt exist`);
      }
      account = account.get({ plain: true });
      const { accountAddress, networkId } = account;

      const isUserPartOfSafe = await transactionUtilService.isUserPartOfSafe({
        accountAddress,
        networkId,
        walletAddress: web3.toCheckSum(walletAddress),
      });
      if (!isUserPartOfSafe) {
        logger.error(`You are not part of safe`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You are not part of safe`);
      }

      let v1MigrationObj = await v1MigrationRepository.findBy(['migrationStatus'], { accountId, organisationId });
      if (!!v1MigrationObj) {
        v1MigrationObj = v1MigrationObj.get({ plain: true });
        logger.error(`Job is already in ${v1MigrationObj.migrationStatus} status`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Job is already in ${v1MigrationObj.migrationStatus} status`);
      }

      v1MigrationObj = await v1MigrationRepository.findBy(['signature', 'id'], { userId: loggedInUserId, signature: { [Op.ne]: null } });
      if (!signature) {
        if (!v1MigrationObj) {
          logger.error(`Please pass signature`);
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Please pass signature`);
        }
        v1MigrationObj = v1MigrationObj.get({ plain: true });
        if (!v1MigrationObj.signature) {
          logger.error(`Please pass signature`);
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Please pass signature`);
        }
        signature = v1MigrationObj.signature;
      }

      logger.info(`Signature for ${loggedInUserId} is ${signature}`);
      const address = web3.verify(SIGNIN_MESSAGE, signature);
      const isValidUser = walletAddress.toLowerCase() === address.toLowerCase();
      if (!isValidUser) {
        logger.error(`V1 Signature verification failed`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `V1 Signature verification failed`);
      }

      const v1SafeData = await v1ApiService.getV1SafeData({ walletAddress, networkId, safeAddress: accountAddress });
      const { encryptionKeyData, organisationType } = v1SafeData;
      const encryptionKey = await v1MigrationUtilService.getEncryptionKey(encryptionKeyData, signature, organisationType);
      if (!encryptionKey) {
        logger.error(`Unable to get encryption key from V1`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Unable to get encryption key from V1`);
      }

      try {
        const data = { organisationId, userId: loggedInUserId, accountId: account.id, signature, encryptionKey };
        v1MigrationObj = await v1MigrationRepository.create(data);
      } catch (error) {
        logger.error(`Signature is already captured`);
      }
      await _startMigration({ organisationId, account, user, v1MigrationObj, encryptionKey });
    };

    const getFailedJobs = async () => {
      const failedJobs = await v1MigrationRepository.getFailedJobs();
      for (const failedJob of failedJobs) {
        const migrationLock = await lock.constructRedisLock();
        const { accountId, organisationId, userId, id, encryptionKey, contactMigration, transactionMigration } = failedJob;
        let account = await accountService.findAccountByAccountId(accountId);
        const user = await userService.findUserByUserId(userId);
        const organisation = await organisationService.findOrgById(organisationId);
        if (!account || !user || !organisation) {
          logger.error(`AccountId doesnt exist`);
        }
        account = account.get({ plain: true });
        user.organisation = organisation.get({ plain: true });
        const { networkId } = account;
        try {
          await lock.lockResource(migrationLock, id, 1000 * 60 * 5);
        } catch (error) {
          return;
        }
        if (transactionMigration === V1_MIGRATION.STATUS.FAILED) {
          // sync transactions
          await v1TransactionMigrationService.syncTransaction({ account, networkId, user, migrationId: id, encryptionKey, ignoreStartStatus: true });
        }
        if (contactMigration === V1_MIGRATION.STATUS.FAILED) {
          // sync contacts
          await v1ContactMigrationService.syncContacts({ account, networkId, user, migrationId: id, encryptionKey, ignoreStartStatus: true });
        }
      }
    };

    return { eligibleForMigration, sync, getMigrationStatus, getFailedJobs };
  }
);
