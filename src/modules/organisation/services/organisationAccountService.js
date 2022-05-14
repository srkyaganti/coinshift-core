const { define } = require('src/containerHelper');
const { difference } = require('ramda');

module.exports = define(
  'organisationAccountService',
  ({
    organisationAccountRepository,
    logger,
    transactionDecorator: { transaction },
    accountService,
    CustomError,
    constants: { RUNTIME_ERROR },
    constants,
  }) => {
    const createOrganisationAccount = async (data) => {
      let { accountId } = data;
      const { organisationId, accountAddress } = data;
      const organisationAccountObj = { organisationId };
      if (!accountId) {
        const account = await accountService.findAccountByAccountAddress(accountAddress);
        accountId = account.id;
      }
      organisationAccountObj.accountId = accountId;
      const organisation = await organisationAccountRepository.create(organisationAccountObj);
      return organisation;
    };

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
      const accountIds = orgAccounts.map((orgAccount) => orgAccount.accountId);
      const allMappedOrgAccounts = await organisationAccountRepository.findAllBy(['id', 'accountName', 'accountId', 'organisationId'], {
        organisationId,
        isActive: true,
      });
      let allMappedOrgAccountIds = [];
      if (allMappedOrgAccounts && allMappedOrgAccounts.length) {
        allMappedOrgAccountIds = allMappedOrgAccounts.map((mappedOrgAccount) => mappedOrgAccount.accountId);
      }
      const deletedAccountIds = difference(allMappedOrgAccountIds, accountIds);
      const addedAccountIds = difference(accountIds, allMappedOrgAccountIds);
      const addedOrgAccounts = [];
      orgAccounts.forEach((item) => {
        if (addedAccountIds.includes(item.accountId)) {
          addedOrgAccounts.push(item);
        }
      });
      const delAccounts = [];
      allMappedOrgAccounts.forEach((item) => {
        if (deletedAccountIds.includes(item.accountId)) {
          delAccounts.push({ accountId: item.accountId, organisationId, isActive: false });
        }
      });
      logger.info(`Organisation added are :: ${addedOrgAccounts.length} length`);
      logger.info(`Organisation removed are :: ${delAccounts.length} length`);
      await transaction(async () => {
        if (addedOrgAccounts.length > 0) {
          await organisationAccountRepository.bulkCreate(addedOrgAccounts);
          await organisationAccountRepository.bulkUpdate(addedOrgAccounts, ['isActive']);
        }
        delAccounts.length > 0 && (await organisationAccountRepository.bulkUpdate(delAccounts, ['isActive']));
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

    const getAccountMapByAccountIds = async (accountIds, organisationId) => {
      const accountMap = new Map();
      const accounts = await accountService.findAccountByAccountIds(accountIds);
      const orgAccountMap = await getOrgAccountMap(accountIds, organisationId);
      for (let account of accounts) {
        let orgAccount = orgAccountMap[account.id];
        account = account.get({ plain: true });
        if (orgAccount) {
          orgAccount = orgAccount.get({ plain: true });
          account.accountName = orgAccount.accountName ? orgAccount.accountName : constants.ACCOUNT.NAME;
        } else {
          account.accountName = constants.ACCOUNT.NAME;
        }
        accountMap.set(account.id, account);
      }
      return accountMap;
    };

    return {
      updateOrganisationAccount,
      createOrganisationAccount,
      findOrganizationAccount,
      createOrUpdateOrganisationAccount,
      bulkOperationOrganisationAccount,
      getAccountMapByAccountIds,
      getOrgAccountMap,
    };
  }
);
