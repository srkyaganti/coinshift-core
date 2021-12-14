import { define } from "../../../containerHelper";

module.exports = define("userService", ({ userRepository, CustomError, constants, logger }) => {
  const createUser = async (data) => {
      let { evmChainCompatibleAddress } = data
      data.isActive = 1
      const userExist = await userRepository.findBy(['id'], { evmChainCompatibleAddress })
      logger.info(`User Exist for given ${evmChainCompatibleAddress} :: ${JSON.stringify(userExist)}`)
      if(userExist) {
          throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'User already created')
      }
      let user = await userRepository.create(data)
      return user
  };

  const updateUser = async (data) => {};

  const findUserBy = async (data) => {
    
  };

  return {
    createUser,
    updateUser,
    findUserBy,
  };
});
