const { define } = require("../../../containerHelper");

module.exports = define("accountService", ({ accountRepository, CustomError, constants, logger }) => {
  const createAccount = async (data) => {
    let { name } = data
    let safe = await accountRepository.findBy(['id'], { name })
    if(safe) {
      logger.info(`safe exist for given ${name} :: ${JSON.stringify(safe)}`)
      throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'safe already created')
    }
    let safeObj = {
      isActive: 1,
      ...data
    }
    safe = await accountRepository.create(safeObj)
    return safe
  };

  const findAccountByAccountAddress = async (accountAddress) => {
    const safe = await accountRepository.findBy(['name', 'accountAddress', 'networkId'], { accountAddress, isActive: 1 })
    return safe
  };

  return {
    createAccount,
    findAccountByAccountAddress
  };
});
