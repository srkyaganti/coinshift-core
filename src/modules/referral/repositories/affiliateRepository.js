const { Sequelize } = require('sequelize');
const { define } = require('src/containerHelper');

module.exports = define('affiliateRepository', ({ sequelize }) => {
  const affiliateModel = sequelize.referral_affiliate;
  const referralModel = sequelize.referral;
  const userReferralModel = sequelize.referral_user;
  const userModel = sequelize.user;

  const findOrCreate = (whereClause, data) => affiliateModel.findOrCreate({ where: whereClause, defaults: data });

  const findAll = (search) =>
    affiliateModel.findAll({
      where: { ...search },
    });

  const findAllAffiliatesIncludingReferrals = () =>
    affiliateModel.findAll({
      include: {
        model: referralModel,
        attributes: ['referralCode', 'signupLimit', 'isActive'],
      },
    });

  const findAffiliateAndStats = (whereClause) =>
    affiliateModel.findAll({
      where: whereClause,
      include: [
        {
          model: referralModel,
          attributes: ['referralCode', 'signupLimit', 'isActive'],
          include: [
            {
              model: userReferralModel,
              include: [
                {
                  model: userModel,
                  attributes: ['email', 'name', 'walletAddress'],
                },
              ],
            },
          ],
        },
      ],
    });

  return {
    findAll,
    findOrCreate,
    findAffiliateAndStats,
    findAllAffiliatesIncludingReferrals,
  };
});
