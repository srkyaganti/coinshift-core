const { define } = require('src/containerHelper');

module.exports = define(
  'userService',
  ({
    userRepository,
    userVerificationService,
    CustomError,
    constants,
    constants: {
      SIGNATURE_VERIFICATION_FAILED,
      USER_ALREADY_CREATED,
      USER_TOKEN_EXPIRY,
    },
    jwt,
    config,
    logger,
  }) => {
    const _generateUserToken = (userInfo) => {
      // Add other attributes as and when required
      const payload = {
        id: userInfo.id,
      };
      return jwt.signin(payload, config.secretKey, {
        expiresIn: USER_TOKEN_EXPIRY,
      });
    };

    const createUser = async (data) => {
      const { walletAddress, signature, signinKey, title, name, email } = data;
      const userExist = await userRepository.findBy(['id'], { walletAddress });
      if (userExist) {
        logger.info(
          `User created for given ${walletAddress} :: ${JSON.stringify(
            userExist
          )}`
        );
        throw new CustomError(
          USER_ALREADY_CREATED.code,
          USER_ALREADY_CREATED.status,
          `User already created for ${walletAddress}. Please login`
        );
      }
      const isVerified = userVerificationService.verifySignature({
        publicKey: walletAddress,
        signature,
        message: signinKey,
      });
      if (!isVerified) {
        throw new CustomError(
          SIGNATURE_VERIFICATION_FAILED.code,
          SIGNATURE_VERIFICATION_FAILED.status,
          'Signature Verification failed'
        );
      }
      const userObj = {
        walletAddress: data.walletAddress,
        name,
        email,
        isActive: true,
        user_additional_info: {
          isVerified: 0,
          title,
          funnel: data.funnel,
        },
      };
      let user = await userRepository.create(userObj);
      user = user.get({ plain: true });
      return _generateUserToken(user);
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
      let user = await userRepository.findBy(
        ['walletAddress', 'name', 'email'],
        { id: userId, isActive: true }
      );
      user = user && user.get({ plain: true });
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
      const users = await userRepository.findAllBy(
        ['id', 'walletAddress', 'name', 'email'],
        { walletAddress }
      );
      return users;
    };

    const findUserAccountOrgByWalletAddresses = async (walletAddress) => {
      const userAccountOrgDetails =
        await userRepository.findUserAccountOrgByWalletAddress(walletAddress);
      return userAccountOrgDetails;
    };

    const bulkCreateUsers = (users) => userRepository.bulkCreate(users);

    const login = async (data) => {
      const { walletAddress } = data;
      const userInfo = await findUserByWalletAddresses(walletAddress);
      return _generateUserToken(userInfo);
    };

    return {
      createUser,
      updateUser,
      findUserByUserId,
      findUserByWalletAddress,
      findUserByWalletAddresses,
      bulkCreateUsers,
      findUserAccountOrgByWalletAddresses,
      login,
    };
  }
);
