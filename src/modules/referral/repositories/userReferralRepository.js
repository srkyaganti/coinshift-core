const { define } = require('src/containerHelper');

module.exports = define('userReferralRepository', ({ sequelize }) => {
  const userReferralModel = sequelize.referral_user;
  const create = (data) => userReferralModel.create(data);
  return {
    create,
  };
});
