const { define } = require('src/containerHelper');

module.exports = define('userReferralRepository', ({ sequelize }) => {
  const userReferralModel = sequelize.referral_user;
  const referralModel = sequelize.referral;
  const create = (data) => userReferralModel.create(data);

  const findReferralByUserId = (userId) => {
    userReferralModel.findBy({
      attributes: ['id'],
      where: { userId },
      include: [
        {
          model: referralModel,
          attributes: ['referralCode'],
        },
      ],
    });
  };
  return {
    create,
    findReferralByUserId,
  };
});
