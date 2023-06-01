const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('accountService', ({ accountRepository, logger }) => {
  const createOrActiveAccount = async (data) => {
    const { accountAddress, networkId } = data;
    let account = await accountRepository.findBy(['id', 'name', 'accountAddress', 'networkId', 'isActive'], { accountAddress, networkId });
    const accountObj = { isActive: true, ...data };
    if (account) {
      logger.info(`Account marked as activate for given account address ${accountAddress} :: ${JSON.stringify(account)}`);
      await accountRepository.update(accountObj, account.id);
    } else {
      account = await accountRepository.create(accountObj);
    }
    return account.get({ plain: true });
  };

  // TODO: change function name
  const findAccountByAccountAddressAndNetworkId = async (accountAddress, networkId) => {
    const account = await accountRepository.findBy(['id', 'accountAddress', 'networkId'], {
      accountAddress,
      networkId,
      isActive: true,
    });

    return account;
  };

  const findAccountByAccountId = async (accountId) =>
    accountRepository.findBy(['id', 'accountAddress', 'networkId', 'createdBy'], {
      id: accountId,
      isActive: true,
    });
  const findAccountById = async (accountId) =>
    accountRepository.findBy(['id', 'accountAddress', 'networkId', 'createdBy', 'name'], {
      id: accountId,
      isActive: true,
    });

  const findAccountByAccountIds = async (accountIds) =>
    accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], {
      id: accountIds,
      isActive: true,
    });

  // TODO: change function name
  const findAccountByAccountAddressesNetworkId = async (accountAddresses) => {
    const accountNetworkSequelize = [];
    for (const accountAddressNetworkId of accountAddresses) {
      const [networkId, accountAddress] = accountAddressNetworkId.split('_');
      accountNetworkSequelize.push({
        networkId,
        accountAddress,
      });
    }
    return accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], {
      [Op.or]: accountNetworkSequelize,
      isActive: true,
    });
  };

  const captureTransactionHash = async ({ data }) => {
    const { id: accountId, transactionHash } = data;
    await accountRepository.update({ transactionHash }, accountId);
  };

  const addAccountAddress = async ({ accountAddress, transactionHash, networkId }) =>
    accountRepository.updateBy({ accountAddress }, { transactionHash, networkId });

  const bulkCreateAccounts = async (accounts) => accountRepository.bulkCreate(accounts);

  const createAccountWithoutAddress = async ({ networkId, source, isImported, transactionHash }) => {
    const account = await accountRepository.create({ isActive: true, networkId, source, isImported, transactionHash });
    return account.get({ plain: true });
  };

  const findOrCreateAccount = async ({ networkId, accountAddress, source, isImported }) =>
    createOrActiveAccount({ networkId, accountAddress, source, isImported });

  const getAccountsToSyncPastTransactions = async () =>
    accountRepository.findAllBy(['id', 'networkId', 'accountAddress'], { accountAddress: { [Op.ne]: null }, networkId: { [Op.notIn]: [4, 5] } });

  const getAccountsToSyncActiveSuperfluidTransactions = async () =>
    accountRepository.findAllBy(['id', 'networkId', 'accountAddress'], { accountAddress: { [Op.ne]: null }, networkId: { [Op.in]: [137] } });

  const captureNonce = async ({ accountId, nonce }) => accountRepository.update({ nonce }, accountId);

  const findByAccountAddressNetworkId = async (accountNetworkArr) => accountRepository.findAllBy(['id'], accountNetworkArr);

  const markAccountAddressesAsDeactive = (accountAddresses) =>
    Promise.all(accountAddresses.map((accountAddress) => accountRepository.updateBy({ isActive: false }, { accountAddress })));

  const findAccountBySafeAddressAndNetworkId = async ({ networkId, safeAddress }) =>
    accountRepository.findBy(['id'], { networkId, accountAddress: safeAddress });

  return {
    createOrActiveAccount,
    bulkCreateAccounts,
    findAccountByAccountAddressAndNetworkId,
    findAccountByAccountAddressesNetworkId,
    createAccountWithoutAddress,
    findAccountByAccountId,
    addAccountAddress,
    captureTransactionHash,
    findOrCreateAccount,
    getAccountsToSyncPastTransactions,
    captureNonce,
    markAccountAddressesAsDeactive,
    findAccountByAccountIds,
    getAccountsToSyncActiveSuperfluidTransactions,
    findAccountById,
    findByAccountAddressNetworkId,
    findAccountBySafeAddressAndNetworkId,
  };
});
