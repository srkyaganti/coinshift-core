import { define } from "../../../containerHelper";

module.exports = define("safeService", ({ safeRepository, CustomError, constants, logger }) => {
  const createSafe = async (data) => {
    let { name } = data
    let safe = await safeRepository.findBy(['id'], { name })
    if(safe) {
      logger.info(`safe exist for given ${name} :: ${JSON.stringify(safe)}`)
      throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'safe already created')
    }
    let safeObj = {
      isActive: 1,
      ...data
    }
    safe = await safeRepository.create(safeObj)
    return safe
  };

  const findSafeBySafeAddress = async (safeAddress) => {
    const safe = await safeRepository.findBy(['name', 'safeAddress', 'networkId'], { safeAddress, isActive: 1 })
    return safe
  };

  return {
    createSafe,
    findSafeBySafeAddress
  };
});
