const { define } = require('src/containerHelper');

module.exports = define(
  'userService',
  ({
    userRepository,
    referralUtilService,
    userVerificationService,
    CustomError,
    constants: {
      cacheKeys,
      SIGNATURE_VERIFICATION_FAILED,
      USER_ALREADY_CREATED,
      SIGNUP_PROCESS_INCOMPLETE,
      USER_NOT_EXIST,
      CACHE_EXPIRY,
      WHITELISTING_FLAGS,
      events,
      notifications,
    },
    userAdditionalInfoRepository,
    transactionDecorator: { transaction },
    logger,
    web3,
    userUtilService,
    cache,
    config,
    jwt,
    container,
    eventService,
  }) => {
    const _signatureVerificationStep = async ({ walletAddress, signature, signinKey }) => {
      const isVerified = await userVerificationService.verifySignature({ walletAddress, signature, message: signinKey });
      if (!isVerified) {
        throw new CustomError(SIGNATURE_VERIFICATION_FAILED.code, SIGNATURE_VERIFICATION_FAILED.status, 'Signature Verification failed');
      }
    };

    const _sendCreatUserSlackNotfications = async (data) => {
      const notificationBody = {
        payload: data,
        organisation: {},
        transaction: {},
        account: {},
        user: {},
        notificationType: notifications.NOTIFICATION_TYPES.SLACK,
      };
      await eventService.publishAppEvent(events.NOTIFICATION.USER.NEW_SIGNUP, notificationBody);
    };

    const createUser = async (data) => {
      const { signature, signinKey, title, name, email, referralCode } = data;
      let referralId;
      let { walletAddress } = data;
      walletAddress = web3.toCheckSum(walletAddress);
      const { whitelistService } = container.cradle;
      if (referralCode) {
        referralId = await referralUtilService.validateReferralCodeExists({ referralCode });
      } else {
        await whitelistService.getWhitelistedUserByWalletAddress(walletAddress, WHITELISTING_FLAGS.CREATE_USER);
      }
      let user = await userRepository.findBy(['id'], { walletAddress });
      user = user && user.get({ plain: true });
      if (user && user?.user_additional_info?.isAuthenticated) {
        logger.info(`User created for given ${walletAddress} :: ${JSON.stringify(user)}`);
        throw new CustomError(USER_ALREADY_CREATED.code, USER_ALREADY_CREATED.status, `User already created for ${walletAddress}. Please login`);
      }
      let createdUser;
      await _signatureVerificationStep({ walletAddress, signature, signinKey });
      const userObj = {
        walletAddress,
        name,
        email,
        isActive: true,
        user_additional_info: { isVerified: 0, isAuthenticated: true, title, funnel: data.funnel },
      };
      if (user && !user?.user_additional_info?.isAuthenticated) {
        await transaction(async () => {
          await userRepository.update({ name: userObj.name, email: userObj.email, createdBy: user.id, updatedBy: user.id }, user.id);
          await userAdditionalInfoRepository.update({ isAuthenticated: true, funnel: data.funnel, createdBy: user.id, updatedBy: user.id }, user.id);
        })();
        await _sendCreatUserSlackNotfications(data);
        return userUtilService.generateUserToken(user);
      }
      await transaction(async () => {
        createdUser = await userRepository.create(userObj);
        createdUser = createdUser.get({ plain: true });
        const userId = createdUser.id;
        await userRepository.update({ createdBy: userId, updatedBy: userId }, userId);
        await userAdditionalInfoRepository.update({ createdBy: userId, updatedBy: userId }, userId);
        referralId && (await referralUtilService.mapReferralCodeToUser({ referralId, userId }));
      })();
      await _sendCreatUserSlackNotfications(data);
      return userUtilService.generateUserToken(createdUser);
    };

    const updateUser = async (data, userId) => {
      let user = await userRepository.findBy(['walletAddress', 'name', 'email', 'id'], { id: userId });
      if (!user) {
        logger.info(`User not exist for given ${userId}`);
        throw new CustomError(USER_NOT_EXIST.code, USER_NOT_EXIST.status, 'User doesnt exists');
      }
      user = user.get({ plain: true });
      const mergeObj = { ...user, ...data };
      await userRepository.update(mergeObj, userId);
      await cache.set(cacheKeys.userInfo(userId), JSON.stringify(mergeObj), CACHE_EXPIRY.USER);
      return mergeObj;
    };

    const findUserByUserId = async (userId) => {
      const info = await cache.get(cacheKeys.userInfo(userId));
      if (!info) {
        let user = await userRepository.findBy(['walletAddress', 'name', 'email', 'id'], { id: userId, isActive: true });
        user = user && user.get({ plain: true });
        await cache.set(cacheKeys.userInfo(userId), JSON.stringify(user), CACHE_EXPIRY.USER);
        return user;
      }
      return JSON.parse(info);
    };

    const findUserByWalletAddress = async (walletAddress) => userRepository.findBy(['id', 'walletAddress', 'name', 'email'], { walletAddress });

    const findUserByUserIds = async (userIds) => userRepository.findAllBy(['id', 'walletAddress', 'name', 'email'], { id: userIds });

    const getUserMapByUserIds = async (userIds) => {
      const userMap = new Map();
      const users = await userRepository.findAllBy(['id', 'walletAddress', 'name', 'email'], { id: userIds });
      for (let user of users) {
        user = user.get({ plain: true });
        userMap.set(user.id, user);
      }
      return userMap;
    };

    const findUserByWalletAddresses = async (walletAddress) => userRepository.findAllBy(['id', 'walletAddress', 'name', 'email'], { walletAddress });

    const findUsersAndOrgDetailsByWalletAddresses = async (walletAddresses, organisationId) =>
      userRepository.findUserAndOrgInfo(walletAddresses, organisationId);

    const findUserAccountOrgByWalletAddresses = async (walletAddress, organisationId) =>
      userRepository.findUserAccountOrgByWalletAddress(walletAddress, organisationId);

    const bulkCreateUsers = (users) => userRepository.bulkCreate(users, { ignoreDuplicates: true });

    const login = async (data) => {
      const { walletAddress, signature, signinKey } = data;
      let userInfo = await findUserByWalletAddress(walletAddress);
      if (!userInfo) {
        throw new CustomError(USER_NOT_EXIST.code, USER_NOT_EXIST.status, "User doesn't exists");
      }
      await _signatureVerificationStep({ walletAddress, signature, signinKey });
      userInfo = userInfo.get({ plain: true });
      if (!userInfo.user_additional_info.isAuthenticated) {
        throw new CustomError(SIGNUP_PROCESS_INCOMPLETE.code, SIGNUP_PROCESS_INCOMPLETE.status, 'Please complete sign up process');
      }
      return userUtilService.generateUserToken(userInfo);
    };

    const verifyToken = async ({ bearerTokenHeader, walletAddress }) => {
      const bearer = bearerTokenHeader.split(' ');
      const bearerToken = bearer[1];
      let payload;
      try {
        payload = jwt.verify(bearerToken, config.secretKey);
        const id = payload?.id;
        const user = await findUserByUserId(id);
        if (!user) {
          return { status: false };
        }
        return { status: user.walletAddress.toLowerCase() === walletAddress.toLowerCase(), name: user.name, email: user.email };
      } catch (error) {
        logger.error(`Error while verifying token`, error);
        return { status: false };
      }
    };

    const findOrCreateUser = async (data) => {
      const { walletAddress } = data;
      let user = await findUserByWalletAddress(walletAddress);
      if (!user) {
        user = await userRepository.create({ walletAddress, user_additional_info: { isVerified: 0, isAuthenticated: true } });
      } else {
        user = user.get({ plain: true });
      }
      if (!user.isActive) {
        await userRepository.update({ isActive: true }, user.id);
      }
      return user;
    };

    const createUserWithoutVerification = async (data) => {
      const { walletAddress, name, email, title } = data;
      return userRepository.create({ walletAddress, email, name, user_additional_info: { title, isVerified: 0 } });
    };

    const deactiveUser = async (userId) => {
      const user = await userRepository.findBy(['id'], { id: userId });
      await userRepository.update({ isActive: false }, userId);
      return user.get({ plain: true });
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
      verifyToken,
      findUserByUserIds,
      findOrCreateUser,
      deactiveUser,
      getUserMapByUserIds,
      createUserWithoutVerification,
      findUsersAndOrgDetailsByWalletAddresses,
    };
  }
);
