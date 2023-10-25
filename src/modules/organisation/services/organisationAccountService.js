const { define } = require('src/containerHelper');
const { difference } = require('ramda');

module.exports = define(
  'organisationAccountService',
  ({
    organisationAccountRepository,
    userAccountOrganisationRepository,
    logger,
    transactionDecorator: { transaction },
    accountService,
    CustomError,
    constants: { RUNTIME_ERROR, ENTITY_NOT_FOUND },
    constants,
  }) => {
    const findOrganizationAccount = async (attributes, search) => organisationAccountRepository.findBy(attributes, search);

    const updateOrganisationAccount = async (data) => {
      const { accountId, organisationId, accountName } = data;
      const organisationAccount = await findOrganizationAccount(['id', 'accountName'], { accountId, organisationId });
      if (organisationAccount) {
        const updateAccountObj = { accountName };
        organisationAccountRepository.update(updateAccountObj, organisationAccount.id);
      }
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organisation Account not found');
    };

    const createOrUpdateOrganisationAccount = async (data) => {
      const { accountId, organisationId, accountName } = data;
      const organisationAccount = await findOrganizationAccount(['id', 'accountName'], { accountId, organisationId, isActive: true });
      if (organisationAccount) {
        const updateAccountObj = { accountName };
        await organisationAccountRepository.update(updateAccountObj, organisationAccount.id);
        return organisationAccount;
      }
      const organisationAccountObj = { organisationId, accountId, accountName, isActive: true };
      return organisationAccountRepository.create(organisationAccountObj);
    };

    const bulkOperationOrganisationAccount = async (orgAccounts, organisationId) => {
      logger.info(`Bulk operation for organisationId bulkOperationOrganisationAccount :: ${organisationId} :: ${JSON.stringify(orgAccounts)}`);
      const accountIds = orgAccounts.map((orgAccount) => orgAccount.accountId);
      const allMappedOrgAccounts = await organisationAccountRepository.findAllBy(['id', 'accountName', 'accountId', 'organisationId'], {
        organisationId,
        isActive: true,
      });
      let allMappedOrgAccountIds = [];
      if (allMappedOrgAccounts && allMappedOrgAccounts.length) {
        allMappedOrgAccountIds = allMappedOrgAccounts.map((mappedOrgAccount) => mappedOrgAccount.accountId);
      }
      const addedAccountIds = difference(accountIds, allMappedOrgAccountIds);
      const addedOrgAccounts = [];
      const alreadyExistingAccountInOrg = [];
      orgAccounts.forEach((item) => {
        if (addedAccountIds.includes(item.accountId)) {
          addedOrgAccounts.push(item);
        } else {
          alreadyExistingAccountInOrg.push(item);
        }
      });

      logger.info(
        `Added ${addedOrgAccounts.length} accounts and updated ${alreadyExistingAccountInOrg.length} in organisationId :: ${organisationId}`
      );
      await transaction(async () => {
        if (addedOrgAccounts.length > 0) {
          await organisationAccountRepository.bulkCreate(addedOrgAccounts);
          await organisationAccountRepository.bulkUpdate(addedOrgAccounts, ['isActive', 'accountName']);
        }

        if (alreadyExistingAccountInOrg.length > 0) {
          await organisationAccountRepository.bulkUpdate(alreadyExistingAccountInOrg, ['isActive', 'accountName']);
        }
      })();
    };

    const getOrgAccountMap = async (accountIds, organisationId) => {
      const orgAccounts = await organisationAccountRepository.findAllBy(['id', 'accountId', 'accountName'], {
        accountId: accountIds,
        organisationId,
        isActive: true,
      });
      const orgAccountMap = orgAccounts.reduce((map, obj) => {
        map[obj.accountId] = obj;
        return map;
      }, {});
      return orgAccountMap;
    };

    const getOrgAccountsMapByOrgId = async (organisationId) => {
      const orgAccounts = await organisationAccountRepository.findAllByWithAccountDetails(['id', 'accountId', 'accountName'], {
        organisationId,
        isActive: true,
      });

      return orgAccounts.reduce((map, obj) => {
        map[obj.accountId] = obj;
        return map;
      }, {});
    };

    const getAccountMapByAccountIds = async (accountIds, organisationId) => {
      const accountMap = new Map();
      const accounts = await accountService.findAccountByAccountIds(accountIds);
      const orgAccountMap = await getOrgAccountMap(accountIds, organisationId);
      for (let account of accounts) {
        let orgAccount = orgAccountMap[account.id];
        account = account.get({ plain: true });
        if (orgAccount) {
          orgAccount = orgAccount.get({ plain: true });
          account.accountName = orgAccount.accountName ?? constants.ACCOUNT.NAME;
        } else {
          account.accountName = constants.ACCOUNT.NAME;
        }
        accountMap.set(account.id, account);
      }
      return accountMap;
    };

    const unlinkAccount = async ({ accountId, organisationId }) => {
      const organisationAccount = await findOrganizationAccount(['id', 'accountName', 'accountId'], { accountId, organisationId });
      if (!organisationAccount) {
        throw new CustomError(ENTITY_NOT_FOUND.code, ENTITY_NOT_FOUND.status, 'Account does not exist in current organsiation');
      }
      const sequelizeObj = { id: accountId, isActive: true };
      const userAccountOrgs = await userAccountOrganisationRepository.findUsersByAccountAddressNetworkIdOrganisationId(sequelizeObj, organisationId);
      const userAccountOrgIdMap = userAccountOrgs
        .filter(({ accountId: orgAccountId }) => accountId === orgAccountId)
        .map((userAccountOrg) => userAccountOrg.id);
      const userAccountsList = userAccountOrgIdMap.map((userAccountOrgId) => userAccountOrgId);

      // unlink all user accounts from organisation
      await transaction(async () => {
        await organisationAccountRepository.update({ isActive: false }, organisationAccount.id);
        await userAccountOrganisationRepository.updateById({ isActive: false }, userAccountsList);
      })();
    };

    return {
      updateOrganisationAccount,
      findOrganizationAccount,
      createOrUpdateOrganisationAccount,
      bulkOperationOrganisationAccount,
      getAccountMapByAccountIds,
      getOrgAccountMap,
      getOrgAccountsMapByOrgId,
      unlinkAccount,
    };
  }
);
