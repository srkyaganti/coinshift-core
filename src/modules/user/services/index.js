import { define } from "../../../containerHelper";
import { merge } from 'ramda';

module.exports = define("userService", ({ userRepository, CustomError, constants, logger }) => {
  const createUser = async (data) => {
    let { evmChainCompatibleAddress } = data
    data.isActive = 1
    const userExist = await userRepository.findBy(['id'], { evmChainCompatibleAddress })
    if(userExist) {
      logger.info(`User not exist for given ${evmChainCompatibleAddress} :: ${JSON.stringify(userExist)}`)
      throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'User already created')
    }
    let user = await userRepository.create(data)
    return user
  };

  const updateUser = async (data, userId) => {
    let user = await userRepository.findBy(['evmChainCompatibleAddress', 'name', 'email', 'isVerified'], { id: userId })
    if(!user) {
      logger.info(`User not exist for given ${userId}`)
      throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'User doesnt exists')
    }
    user = user.get({ plain: true })
    let mergeObj = Object.assign({}, user, data);
    await userRepository.update(data, userId)
  };

  const findUserByUserId = async (userId) => {
    const user = await userRepository.findBy(['evmChainCompatibleAddress', 'name', 'email', 'isVerified'], { id: userId })
    return user
  };

  return {
    createUser,
    updateUser,
    findUserByUserId,
  };
});
