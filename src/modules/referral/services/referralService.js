const { define } = require('src/containerHelper');

module.exports = define('referralService', ({ referralRepository }) => {
  const deactivateReferralCode = async (data) => {
    const { referralCode } = data;
    const response = await referralRepository.deactivate(referralCode);
    return response;
  };
  return {
    deactivateReferralCode,
  };
});
