const { define } = require('src/containerHelper');

module.exports = define('whitelistService', ({ userService, eventService, whitelistRepository, CustomError, constants: { RUNTIME_ERROR } }) => {
  const predictUserFlow = async ({ data }) => {
    const { walletAddress } = data;
    let userInfo = await userService.findUserByWalletAddress(walletAddress);
    if (!userInfo) {
      const userExistInWhitelist = await whitelistRepository.findBy(['id', 'status'], { address: walletAddress });
      if (!userExistInWhitelist) {
        // show join feature flow
        return {
          flow: 'JOIN',
          createOrganisation: false,
        };
      }
      if (userExistInWhitelist.status === 'PENDING') {
        return {
          flow: 'UNDER_REVIEW',
          createOrganisation: false,
        };
      }
      if (userExistInWhitelist.status === 'APPROVED') {
        return {
          flow: 'SIGNUP',
          createOrganisation: true,
        };
      }
      return {
        flow: 'SIGNUP',
        createOrganisation: false,
      };
      // show sign up flow
    }
    userInfo = userInfo.get({ plain: true });
    const userExistInWhitelist = await whitelistRepository.findBy(['id', 'address', 'status'], { address: walletAddress });
    if (!userInfo.user_additional_info.isAuthenticated) {
      // show sign up flow
      return {
        flow: 'SIGNUP',
        createOrganisation: false,
      };
    }
    const canCreateOrganisation = userExistInWhitelist?.address === userInfo.walletAddress;
    // show login
    return {
      flow: 'LOGIN',
      createOrganisation: canCreateOrganisation,
    };
  };

  const createWhitelistInvitation = async ({ data }) => {
    const { walletAddress, email } = data;
    const socialHandlers = { twitter: data?.twitter, discord: data?.discord, telegram: data?.telegram };
    const userExistInWhitelist = await whitelistRepository.findBy(['id', 'status'], { address: walletAddress });
    if (!userExistInWhitelist) {
      await whitelistRepository.create({ address: walletAddress, email, socialHandlers, status: 'PENDING' });
    } else if (userExistInWhitelist.status === 'APPROVED') {
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You already sended the invitation');
    } else {
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'We are reviewing your invitation');
    }
  };

  const getWhitelistedUsers = async () => whitelistRepository.findAllBy(['id', 'address', 'status'], {});

  const getWhitelistedUserByWalletAddress = async (walletAddress) => {
    if (process.env.IS_WHITELIST_ENABLED && process.env.IS_WHITELIST_ENABLED === 'true') {
      const whitelistObj = await whitelistRepository.findBy(['id', 'address', 'status'], { address: walletAddress });
      if (!whitelistObj) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not allowed to register');
      }
      if (whitelistObj.status === 'PENDING') {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'We are reviewing your request');
      }
    }
  };

  const approveRequest = async (walletAddresses) =>
    Promise.all(walletAddresses.map((walletAddress) => whitelistRepository.update({ status: 'APPROVED' }, walletAddress)));

  // for testing purpose
  const test = async (index) => {
    const name = `vikram${index}`;
    await eventService.publishAppEvent('test', { name });
  };

  // for testing purpose
  const test1 = async ({ data }) => {
    console.log('data', data);
  };

  // for (let index = 0; index < 10; index++) {
  //   test(index);
  // }

  return {
    predictUserFlow,
    createWhitelistInvitation,
    getWhitelistedUsers,
    getWhitelistedUserByWalletAddress,
    approveRequest,
    test1: eventService.subscribeToAppEvent('test', test1),
  };
});
