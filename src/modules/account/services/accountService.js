const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('accountService', ({ accountRepository, logger, transactionEntityActionLogService, gnosisService }) => {
  const createOrActiveAccount = async (data) => {
    const { accountAddress } = data;
    let account = await accountRepository.findBy(['id', 'name', 'accountAddress', 'networkId', 'isActive'], { accountAddress });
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

  const findAccountByAccountAddress = async (accountAddress) => {
    const account = await accountRepository.findBy(['id', 'accountAddress', 'networkId'], {
      accountAddress,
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

  const findAccountByAccountAddresses = async (accountAddresses) => {
    const accounts = await accountRepository.findAllBy(['id', 'accountAddress', 'networkId'], {
      accountAddress: accountAddresses,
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

  const addAccountAddress = async ({ accountAddress, transactionHash }) => accountRepository.updateBy({ accountAddress }, { transactionHash });

  const bulkCreateAccounts = async (accounts) => accountRepository.bulkCreate(accounts);

  const createAccountWithoutAddress = async ({ networkId, source, isImported }) => {
    const account = await accountRepository.create({ isActive: true, networkId, source, isImported });
    return account.get({ plain: true });
  };

  const findOrCreateAccount = async ({ networkId, accountAddress, source, isImported }) =>
    createOrActiveAccount({ networkId, accountAddress, source, isImported });

  const getGhostRecords = async () => {
    const ghostRows = await accountRepository.findAllByWithLimit(
      ['id', 'transactionHash'],
      { accountAddress: null, transactionHash: { [Op.ne]: null } },
      50
    );
    const accountIds = ghostRows.map((ghostRow) => ghostRow.id);
    if (accountIds.length) {
      const transactionActionArr = await transactionEntityActionLogService.findTransactionActionByIds(accountIds);
      for (let ghostRow of ghostRows) {
        ghostRow = ghostRow.get({ plain: true });
        const transactionActionObj = transactionActionArr.find((transactionAction) => ghostRow.id === transactionAction.entityId);
        ghostRow.callData = transactionActionObj.metadata;
      }
      return ghostRows;
    }
    return [];
  };

  const captureNonce = async ({ accountId, nonce }) => accountRepository.update({ nonce }, accountId);

  const markAccountAddressesAsDeactive = (accountAddresses) =>
    Promise.all(accountAddresses.map((accountAddress) => accountRepository.updateBy({ isActive: false }, { accountAddress })));

  return {
    createOrActiveAccount,
    bulkCreateAccounts,
    findAccountByAccountAddress,
    findAccountByAccountAddresses,
    createAccountWithoutAddress,
    findAccountByAccountId,
    addAccountAddress,
    captureTransactionHash,
    findOrCreateAccount,
    getGhostRecords,
    captureNonce,
    markAccountAddressesAsDeactive,
    findAccountByAccountIds,
  };
});
