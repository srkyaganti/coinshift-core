const { Op } = require('sequelize');
const { define } = require('src/containerHelper');

module.exports = define(
  'referralService',
  ({ referralRepository, affiliateRepository, utils, CustomError, constants: { RUNTIME_ERROR, INSUFFICIENT_DATA }, config }) => {
    const deactivateReferralCode = async (data) => {
      const { referralCode } = data;
      const response = await referralRepository.deactivate(referralCode);
      return response;
    };

    const getReferralStats = async () => {
      const response = await referralRepository;
      return response;
    };

    return {
      deactivateReferralCode,
    };
  }
);
