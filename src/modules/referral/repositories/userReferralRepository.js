const { define } = require('src/containerHelper');

module.exports = define('userReferralRepository', ({ sequelize }) => {
  const userReferralModel = sequelize.referral_user;
  const referralModel = sequelize.referral;
  const create = (data) => userReferralModel.create(data);

  const findReferralByUserId = (userId) =>
    userReferralModel.findOne({
      attributes: ['id'],
      where: { userId },
      include: [
        {
          model: referralModel,
          attributes: ['referralCode'],
        },
      ],
    });

  const countReferralUsers = (referralCode) =>
    userReferralModel.count({
      include: {
        model: referralModel,
        where: { referralCode },
      },
    });

  return {
    create,
    findReferralByUserId,
    countReferralUsers,
  };
});
