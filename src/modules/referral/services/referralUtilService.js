const { define } = require('src/containerHelper');

module.exports = define('referralUtilService', ({ referralRepository, userReferralRepository, CustomError, constants: { RUNTIME_ERROR } }) => {
  const validateReferralCodeExists = async ({ referralCode }) => {
    const referralIdResult = await referralRepository.findBy(['id'], { referralCode, isActive: true });

    if (!referralIdResult) {
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Referral Code Invalid');
    }

    return referralIdResult.id;
  };

  const mapReferralCodeToUser = ({ referralId, userId }) => userReferralRepository.create({ referralId, userId });

  return {
    validateReferralCodeExists,
    mapReferralCodeToUser,
  };
});
