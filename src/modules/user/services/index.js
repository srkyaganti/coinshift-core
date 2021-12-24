const { define } = require('src/containerHelper');

module.exports = define(
  'userService',
  ({
    userRepository,
    userVerificationService,
    userAdditionalInfoRepository,
    CustomError,
    constants,
    logger,
  }) => {
    const createUser = async (data) => {
      const { walletAddress, signature, signinKey } = data;
      const userExist = await userRepository.findBy(['id'], { walletAddress });
      if (userExist) {
        logger.info(
          `User created for given ${walletAddress} :: ${JSON.stringify(
            userExist
          )}`
        );
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'User already created'
        );
      }
      const isVerified = userVerificationService.verifySignature({
        publicKey: walletAddress,
        signature,
        message: signinKey,
      });
      if (!isVerified) {
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'Verification failed'
        );
      }
      const userObj = {
        walletAddress: data.walletAddress,
        name: data.name,
        email: data.email,
        isActive: 1,
        user_additional_info: {
          isVerified: 0,
          isAccountActivated: 1,
          funnel: data.funnel,
        },
      };
      const user = await userRepository.create(userObj);
      return user;
    };

    const updateUser = async (data, userId) => {
      let user = await userRepository.findBy(
        ['walletAddress', 'name', 'email'],
        { id: userId }
      );
      if (!user) {
        logger.info(`User not exist for given ${userId}`);
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'User doesnt exists'
        );
      }
      user = user.get({ plain: true });
      const mergeObj = { ...user, ...data };
      await userRepository.update(mergeObj, userId);
    };

    const findUserByUserId = async (userId) => {
      const user = await userRepository.findBy(
        ['walletAddress', 'name', 'email'],
        { id: userId, isActive: 1 }
      );
      return user;
    };

    const findUserByWalletAddress = async (walletAddress) => {
      const user = await userRepository.findBy(
        ['walletAddress', 'name', 'email'],
        { walletAddress }
      );
      return user;
    };

    const findUserByWalletAddresses = async (walletAddress) => {
      const user = await userRepository.findAllBy(
        ['id', 'walletAddress', 'name', 'email'],
        { walletAddress }
      );
      return user;
    };

    const activateUserByUserId = async (userId) => {
      let userAdditionalInfo = await userAdditionalInfoRepository.findBy(
        ['isAccountActivated'],
        { userId }
      );
      userAdditionalInfo = userAdditionalInfo.get({ plain: true });
      if (userAdditionalInfo.isAccountActivated === 1) {
        logger.info(`Account is already activated for user ${userId}`);
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'Account is already activated'
        );
      }
      const updated = await userAdditionalInfoRepository.update(
        { isAccountActivated: 1 },
        userId
      );
      return updated;
    };

    const bulkCreateUsers = async (users) => {
      const user = await userRepository.bulkCreate(users);
      return user;
    };

    return {
      createUser,
      updateUser,
      findUserByUserId,
      findUserByWalletAddress,
      findUserByWalletAddresses,
      activateUserByUserId,
      bulkCreateUsers,
    };
  }
);
