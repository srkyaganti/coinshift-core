const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('accountService', ({ accountRepository, logger, transactionEntityActionLogService }) => {
  const createOrActiveAccount = async (data) => {
    const { accountAddress } = data;
    let account = await accountRepository.findBy(['id', 'name', 'accountAddress', 'networkId', 'isActive'], { accountAddress });
    if (account) {
      logger.info(`Account marked as activate for given ${accountAddress} :: ${JSON.stringify(account)}`);
      const accountObj = { isActive: true, ...data };
      await accountRepository.update(accountObj, account.id);
      return account;
    }
    const accountObj = { isActive: true, ...data };
    account = await accountRepository.create(accountObj);
    return account;
  };

  const findAccountByAccountAddress = async (accountAddress) =>
    accountRepository.findBy(['id', 'name', 'accountAddress', 'networkId'], {
      accountAddress,
      isActive: true,
    });

  const findAccountByAccountId = async (accountId) =>
    accountRepository.findBy(['id', 'name', 'accountAddress', 'networkId', 'threshold', 'createdBy'], {
      id: accountId,
      isActive: true,
    });

  const findAccountByAccountIds = async (accountIds) =>
    accountRepository.findAllBy(['id', 'name', 'accountAddress', 'networkId', 'threshold'], {
      id: accountIds,
      isActive: true,
    });

  const getAccountMapByAccountIds = async (accountIds) => {
    const accountMap = new Map();
    const accounts = await accountRepository.findAllBy(['id', 'name', 'accountAddress', 'networkId', 'threshold'], {
      id: accountIds,
      isActive: true,
    });
    for (const account of accounts) {
      // TODO - need to check on basis of source
      if (!account.name) {
        account.name = 'Gnosis Safe';
      }
      accountMap.set(account.id, account);
    }
    return accountMap;
  };

  const findAccountByAccountAddresses = async (accountAddresses) =>
    accountRepository.findAllBy(['id', 'name', 'accountAddress', 'networkId', 'threshold'], {
      accountAddress: accountAddresses,
      isActive: true,
    });

  const captureTransactionHash = async ({ data }) => {
    const { id: accountId, transactionHash } = data;
    await accountRepository.update({ transactionHash }, accountId);
  };

  const captureThreshold = async (data) => {
    const { accountId, threshold } = data;
    await accountRepository.update({ threshold }, accountId);
  };

  const addAccountAddress = async ({ accountAddress, transactionHash }) => accountRepository.updateBy({ accountAddress }, { transactionHash });

  const bulkCreateAccounts = async (accounts) => accountRepository.bulkCreate(accounts);

  const createAccountWithoutAddress = async ({ networkId, threshold, source, isImported }) => {
    const accountObj = { isActive: true, networkId, threshold, source, isImported };
    let account = await accountRepository.create(accountObj);
    account = account.get({ plain: true });
    return account;
  };

  const findOrCreateAccount = async ({ networkId, accountAddress, threshold, source, isImported }) => {
    const account = await createOrActiveAccount({ networkId, accountAddress, threshold, source, isImported });
    return account;
  };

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
    getAccountMapByAccountIds,
    captureThreshold,
    findAccountByAccountIds,
  };
});
