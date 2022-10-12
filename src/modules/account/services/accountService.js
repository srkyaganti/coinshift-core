const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('accountService', ({ accountRepository, logger, gnosisService }) => {
  const createOrActiveAccount = async (data) => {
    const { accountAddress, networkId } = data;
    let account = await accountRepository.findBy(['id', 'name', 'accountAddress', 'networkId', 'isActive'], { accountAddress, networkId });
    if (account) {
      logger.info(`Account marked as activate for given ${accountAddress} :: ${JSON.stringify(account)}`);
      const accountObj = { isActive: true, ...data };
      await accountRepository.update(accountObj, account.id);

      const safeThresholdsResponse = await gnosisService.getSafeThresholds({
        requests: [{ safeAddress: account.accountAddress, networkId: account.networkId }],
      });
      account.dataValues.threshold = safeThresholdsResponse[account.accountAddress][account.networkId];

      return account;
    }
    const accountObj = { isActive: true, ...data };
    account = await accountRepository.create(accountObj);
    const safeThresholdsResponse = await gnosisService.getSafeThresholds({
      requests: [{ safeAddress: account.accountAddress, networkId: account.networkId }],
    });
    account.dataValues.threshold = safeThresholdsResponse[account.accountAddress][account.networkId];
    return account;
  };

  // TODO: change function name
  const findAccountByAccountAddressAndNetworkId = async (accountAddress, networkId) => {
    const account = await accountRepository.findBy(['id', 'accountAddress', 'networkId'], {
      accountAddress,
      networkId,
      isActive: true,
    });

    if (account) {
      const safeThresholdsResponse = await gnosisService.getSafeThresholds({
        requests: [{ safeAddress: account.accountAddress, networkId: account.networkId }],
      });
      account.dataValues.threshold = safeThresholdsResponse[account.accountAddress][account.networkId];
    }

    return account;
  };

  const findAccountByAccountId = async (accountId) => {
    const account = await accountRepository.findBy(['id', 'accountAddress', 'networkId', 'createdBy'], {
      id: accountId,
      isActive: true,
    });

    if (account?.accountAddress) {
      if (account) {
        const safeThresholdsResponse = await gnosisService.getSafeThresholds({
          requests: [{ safeAddress: account.accountAddress, networkId: account.networkId }],
        });
        account.dataValues.threshold = safeThresholdsResponse[account.accountAddress][account.networkId];
      }
    }

    return account;
  };
  const findAccountById = async (accountId) => {
    const account = await accountRepository.findBy(['id', 'accountAddress', 'networkId', 'createdBy', 'name'], {
      id: accountId,
      isActive: true,
    });
    return account;
  };

  const findAccountByAccountIds = async (accountIds) => {
    const accounts = await accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], {
      id: accountIds,
      isActive: true,
    });

    const safeThresholdsRequest = accounts.map(({ accountAddress: safeAddress, networkId }) => ({ safeAddress, networkId }));
    const safeThresholdsResponse = await gnosisService.getSafeThresholds({ requests: safeThresholdsRequest });
    accounts.forEach((account) => {
      account.dataValues.threshold = safeThresholdsResponse[account.accountAddress][account.networkId];
    });

    return accounts;
  };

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
    const accounts = await accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], {
      [Op.or]: accountNetworkSequelize,
      isActive: true,
    });

    const safeThresholdsRequest = accounts.map(({ accountAddress: safeAddress, networkId }) => ({ safeAddress, networkId }));
    const safeThresholdsResponse = await gnosisService.getSafeThresholds({ requests: safeThresholdsRequest });
    accounts.forEach((account) => {
      account.dataValues.threshold = safeThresholdsResponse[account.accountAddress][account.networkId];
    });

    return accounts;
  };

  const captureTransactionHash = async ({ data }) => {
    const { id: accountId, transactionHash } = data;
    await accountRepository.update({ transactionHash }, accountId);
  };

  const addAccountAddress = async ({ accountAddress, transactionHash, networkId }) =>
    accountRepository.updateBy({ accountAddress }, { transactionHash, networkId });

  const bulkCreateAccounts = async (accounts) => accountRepository.bulkCreate(accounts);

  const createAccountWithoutAddress = async ({ networkId, source, isImported }) => {
    const account = await accountRepository.create({ isActive: true, networkId, source, isImported });
    return account.get({ plain: true });
  };

  const findOrCreateAccount = async ({ networkId, accountAddress, source, isImported }) =>
    createOrActiveAccount({ networkId, accountAddress, source, isImported });

  const getAccountsToSyncPastTransactions = async ({ offset, limit }) =>
    accountRepository.findAllByWithLimit(
      ['id', 'networkId', 'accountAddress'],
      { accountAddress: { [Op.ne]: null }, networkId: { [Op.ne]: 4 } },
      offset,
      limit
    );

  const getAccountsToSyncActiveSuperfluidTransactions = async ({ offset, limit }) =>
    accountRepository.findAllByWithLimit(
      ['id', 'networkId', 'accountAddress'],
      { accountAddress: { [Op.ne]: null }, networkId: { [Op.in]: [137] } },
      offset,
      limit
    );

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
