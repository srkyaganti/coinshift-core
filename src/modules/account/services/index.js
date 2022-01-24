const { define } = require('src/containerHelper');

module.exports = define(
  'accountService',
  ({ accountRepository, CustomError, constants, logger }) => {
    const createAccount = async (data) => {
      const { accountAddress } = data;
      let account = await accountRepository.findBy(['id'], { accountAddress });
      if (account) {
        logger.info(
          `Account exist for given ${accountAddress} :: ${JSON.stringify(
            account
          )}`
        );
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'safe already created'
        );
      }
      const accountObj = {
        isActive: true,
        ...data,
      };
      account = await accountRepository.create(accountObj);
      return account;
    };

    const findAccountByAccountAddress = async (accountAddress) => {
      const accounts = await accountRepository.findBy(
        ['id', 'name', 'accountAddress', 'networkId'],
        { accountAddress, isActive: true }
      );
      return accounts;
    };

    const findAccountByAccountAddresses = async (accountAddresses) => {
      const accounts = await accountRepository.findAllBy(
        ['id', 'name', 'accountAddress', 'networkId'],
        { accountAddress: accountAddresses, isActive: true }
      );
      return accounts;
    };

    const bulkCreateAccounts = async (accounts) => {
      const accountsInstance = await accountRepository.bulkCreate(accounts);
      return accountsInstance;
    };

    const findOrCreateAccount = async ({
      networkId,
      accountAddress,
      threshold,
      isImported,
    }) => {
      let account = await findAccountByAccountAddress(accountAddress);
      if (!account) {
        account = await createAccount({
          networkId,
          accountAddress,
          threshold,
          isImported,
        });
      }
      account = account.get({ plain: true });
      return account;
    };

    return {
      createAccount,
      bulkCreateAccounts,
      findAccountByAccountAddress,
      findAccountByAccountAddresses,
      findOrCreateAccount,
    };
  }
);
