const { define } = require('src/containerHelper');

module.exports = define('whitelistService', ({ userService, whitelistRepository, CustomError, constants: { RUNTIME_ERROR } }) => {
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
      if (userExistInWhitelist.status === 'CREATED') {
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
    const { walletAddress } = data;
    const userExistInWhitelist = await whitelistRepository.findBy(['id', 'status'], { address: walletAddress });
    if (!userExistInWhitelist) {
      await whitelistRepository.create({ address: walletAddress, status: 'PENDING' });
    } else if (userExistInWhitelist.status === 'CREATED') {
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You already sended the invitation');
    } else {
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'We are reviewing your invitation');
    }
  };

  const getWhitelistedUsers = async () => whitelistRepository.findAllBy(['id', 'address', 'status'], {});

  return {
    predictUserFlow,
    createWhitelistInvitation,
    getWhitelistedUsers,
  };
});
