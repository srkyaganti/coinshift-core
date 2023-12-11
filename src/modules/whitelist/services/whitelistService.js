const { define } = require('src/containerHelper');

module.exports = define(
  'whitelistService',
  ({
    userService,
    userOrganisationService,
    web3,
    whitelistRepository,
    CustomError,
    referralUtilService,
    userReferralRepository,
    constants: { RUNTIME_ERROR, WHITELISTING_FLAGS, ORGANISATION_STATUS },
  }) => {
    const predictUserFlow = async ({ data }) => {
      let { walletAddress } = data;
      const { referralCode } = data;
      walletAddress = web3.toCheckSum(walletAddress);

      // eslint-disable-next-line prefer-const
      let [userInfo, userExistInWhitelist] = await Promise.all([
        userService.findUserByWalletAddress(walletAddress),
        whitelistRepository.findBy(['id', 'address', 'status'], { address: walletAddress }),
      ]);

      const isReferralCodeValid = !!referralCode ? await referralUtilService.validateReferralCodeExists({ referralCode }) : false;

      if (!userInfo) {
        if (!!isReferralCodeValid) {
          // if new user register with referral code, by pass flow
          return {
            flow: 'SIGNUP',
            createOrganisation: true,
          };
        }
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
          flow: 'JOIN',
          createOrganisation: false,
        };
        // show sign up flow
      }
      userInfo = userInfo.get({ plain: true });

      let [userOrgList, userReferralCodeObj] = await Promise.all([
        userOrganisationService.findAllUserOrgByUserId(userInfo.id),
        referralUtilService.getReferralCodeByUserId({ userId: userInfo.id }),
      ]);

      if (!userReferralCodeObj && !!isReferralCodeValid) {
        userReferralCodeObj = {
          referralId: isReferralCodeValid,
          userId: userInfo.id,
        };
        await userReferralRepository.create(userReferralCodeObj);
      }

      if (!!userReferralCodeObj) {
        // if existing user comes, then bypass register flow
        return {
          flow: (!!userInfo?.user_additional_info?.isAuthenticated) ? 'LOGIN' : 'SIGNUP',
          createOrganisation: true,
        };
      }

      const doJoinWhitelist = userOrgList.some((userOrg) => userOrg.status !== ORGANISATION_STATUS.PENDING);

      const canCreateOrganisation = web3.toCheckSum(userExistInWhitelist?.address) === web3.toCheckSum(userInfo.walletAddress);

      if (!doJoinWhitelist && !userExistInWhitelist) {
        // show sign up flow
        return {
          flow: 'JOIN',
          createOrganisation: canCreateOrganisation,
        };
      }

      if (!userInfo.user_additional_info.isAuthenticated) {
        // show sign up flow
        return {
          flow: 'SIGNUP',
          createOrganisation: false,
        };
      }
      // show login
      return {
        flow: 'LOGIN',
        createOrganisation: canCreateOrganisation,
      };
    };

    const createWhitelistInvitation = async ({ data }) => {
      const { email } = data;
      let { walletAddress } = data;
      walletAddress = web3.toCheckSum(walletAddress);
      const socialHandlers = { twitter: data?.twitter, discord: data?.discord, telegram: data?.telegram };
      const userExistInWhitelist = await whitelistRepository.findBy(['id', 'status'], { address: walletAddress });
      if (!userExistInWhitelist) {
        await whitelistRepository.create({ address: walletAddress, email, socialHandlers, status: 'APPROVED' });
      } else if (userExistInWhitelist.status === 'APPROVED') {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You already sended the invitation');
      } else {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'We are reviewing your invitation');
      }
    };

    const getWhitelistedUsers = async () => whitelistRepository.findAllBy(['id', 'address', 'status'], {});

    const getWhitelistedUserByWalletAddress = async (walletAddress, flowFlag) => {
      if (process.env.IS_WHITELIST_ENABLED && process.env.IS_WHITELIST_ENABLED === 'true') {
        const userInfo = await userService.findUserByWalletAddress(walletAddress);
        if (!!userInfo) {
          const referralCode = await referralUtilService.getReferralCodeByUserId({ userId: userInfo.id });
          // if user is referee, then bypass the whitelist flow
          if (!!referralCode) {
            return;
          }
        }
        const whitelistObj = await whitelistRepository.findBy(['id', 'address', 'status'], { address: walletAddress });
        if (whitelistObj) {
          if (
            (flowFlag === WHITELISTING_FLAGS.CREATE_ORGANISATION || flowFlag === WHITELISTING_FLAGS.CREATE_USER) &&
            whitelistObj.status === 'PENDING'
          ) {
            throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'We are reviewing your request');
          }
        } else {
          if (flowFlag === WHITELISTING_FLAGS.CREATE_USER && !userInfo) {
            throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not allowed to register');
          }
          // if (flowFlag === WHITELISTING_FLAGS.CREATE_USER && userInfo && !userInfo.user_additional_info.isAuthenticated) {
          //   throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Please do complete signup');
          // }
          if (flowFlag === WHITELISTING_FLAGS.CREATE_ORGANISATION) {
            throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Not allowed to created org');
          }
        }
      }
    };

    const approveRequest = async (walletAddresses) =>
      Promise.all(walletAddresses.map((walletAddress) => whitelistRepository.update({ status: 'APPROVED' }, walletAddress)));

    return {
      predictUserFlow,
      createWhitelistInvitation,
      getWhitelistedUsers,
      getWhitelistedUserByWalletAddress,
      approveRequest,
    };
  }
);
