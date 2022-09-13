const { define } = require('src/containerHelper');

module.exports = define(
  'referralUtilService',
  ({ referralRepository, userReferralRepository, CustomError, constants: { REFERRAL_CODE_INVALID } }) => {
    const validateReferralCodeExists = async ({ referralCode }) => {
      const referralIdResult = await referralRepository.findBy(['id', 'signupLimit'], { referralCode, isActive: true });

      if (!referralIdResult) {
        throw new CustomError(REFERRAL_CODE_INVALID.code, REFERRAL_CODE_INVALID.status, 'Referral code invalid');
      }

      const count = await userReferralRepository.countReferralUsers(referralCode);

      if (count >= referralIdResult.signupLimit) {
        throw new CustomError(REFERRAL_CODE_INVALID.code, REFERRAL_CODE_INVALID.status, 'Referral code limit exhausted');
      }

      return referralIdResult.id;
    };

    const mapReferralCodeToUser = ({ referralId, userId }) => userReferralRepository.create({ referralId, userId });

    const getReferralCodeByUserId = ({ userId }) => userReferralRepository.findReferralByUserId(userId);

    return {
      validateReferralCodeExists,
      mapReferralCodeToUser,
      getReferralCodeByUserId,
    };
  }
);
