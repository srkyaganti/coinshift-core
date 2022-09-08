const { define } = require('src/containerHelper');

module.exports = define(
  'referralUtilService',
  ({ referralRepository, userReferralRepository, CustomError, constants: { REFERRAL_CODE_INVALID } }) => {
    const validateReferralCodeExists = async ({ referralCode }) => {
      const referralIdResult = await referralRepository.findBy(['id'], { referralCode, isActive: true });

      if (!referralIdResult) {
        throw new CustomError(REFERRAL_CODE_INVALID.code, REFERRAL_CODE_INVALID.status, 'Referral Code Invalid');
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
