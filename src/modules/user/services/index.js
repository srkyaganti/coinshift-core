const { define } = require('src/containerHelper');

module.exports = define(
  'userService',
  ({
    userRepository,
    userVerificationService,
    CustomError,
    constants: {
      SIGNATURE_VERIFICATION_FAILED,
      USER_ALREADY_CREATED,
      USER_TOKEN_EXPIRY,
      RUNTIME_ERROR,
      USER_NOT_EXIST,
    },
    userAdditionalInfoRepository,
    transactionDecorator: { transaction },
    jwt,
    config,
    logger,
  }) => {
    const _signatureVerificationStep = ({
      walletAddress,
      signature,
      signinKey,
    }) => {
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
    };

    const _generateUserToken = (userInfo) => {
      // Add other attributes as and when required
      const payload = {
        id: userInfo.id,
        walletAddress: userInfo.walletAddress,
      };
      return jwt.signin(payload, config.secretKey, {
        expiresIn: USER_TOKEN_EXPIRY,
      });
    };

    const createUser = async (data) => {
      const { walletAddress, signature, signinKey, title, name, email } = data;
      let createdUser;
      let user = await userRepository.findBy(['id'], { walletAddress });
      user = user && user.get({ plain: true });
      if (user && user?.user_additional_info?.isAuthenticated) {
        logger.info(
          `User created for given ${walletAddress} :: ${JSON.stringify(user)}`
        );
        throw new CustomError(
          USER_ALREADY_CREATED.code,
          USER_ALREADY_CREATED.status,
          `User already created for ${walletAddress}. Please login`
        );
      }
      _signatureVerificationStep({
        walletAddress,
        signature,
        signinKey,
      });
      const userObj = {
        walletAddress: data.walletAddress,
        name,
        email,
        isActive: true,
        user_additional_info: {
          isVerified: 0,
          isAuthenticated: true,
          title,
          funnel: data.funnel,
        },
      };
      if (user && !user?.user_additional_info?.isAuthenticated) {
        await transaction(async () => {
          await userRepository.update(
            {
              name: userObj.name,
              email: userObj.email,
              createdBy: user.id,
              updatedBy: user.id,
            },
            user.id
          );
          await userAdditionalInfoRepository.update(
            {
              isAuthenticated: true,
              funnel: data.funnel,
              createdBy: user.id,
              updatedBy: user.id,
            },
            user.id
          );
        })();
        return _generateUserToken(user);
      }
      await transaction(async () => {
        createdUser = await userRepository.create(userObj);
        createdUser = createdUser.get({ plain: true });
        const userId = createdUser.id;
        await userRepository.update(
          {
            createdBy: userId,
            updatedBy: userId,
          },
          userId
        );
        await userAdditionalInfoRepository.update(
          {
            createdBy: userId,
            updatedBy: userId,
          },
          userId
        );
      })();
      return _generateUserToken(createdUser);
    };

    const updateUser = async (data, userId) => {
      let user = await userRepository.findBy(
        ['walletAddress', 'name', 'email'],
        { id: userId }
      );
      if (!user) {
        logger.info(`User not exist for given ${userId}`);
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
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
        ['id', 'walletAddress', 'name', 'email'],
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
      const { walletAddress, signature, signinKey } = data;
      let userInfo = await findUserByWalletAddress(walletAddress);
      if (!userInfo) {
        throw new CustomError(
          USER_NOT_EXIST.code,
          USER_NOT_EXIST.status,
          "User doesn't exists"
        );
      }
      _signatureVerificationStep({
        walletAddress,
        signature,
        signinKey,
      });
      userInfo = userInfo.get({ plain: true });
      if (!userInfo.user_additional_info.isAuthenticated) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          'Please complete sign up process'
        );
      }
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
