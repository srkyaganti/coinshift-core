const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationService',
  ({ accountRepository, CustomError, constants, logger }) => {
    const bulkCreateAccounts = async (data) => {
      const { name } = data;
      let account = await accountRepository.findBy(['id'], { name });
      if (account) {
        logger.info(
          `Account exist for given ${name} :: ${JSON.stringify(account)}`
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

    return {
      bulkCreateAccounts,
    };
  }
);
