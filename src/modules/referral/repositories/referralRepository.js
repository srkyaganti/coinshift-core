const { define } = require('src/containerHelper');

module.exports = define('referralRepository', ({ sequelize }) => {
  const referralModel = sequelize.referral;
  const affiliateModel = sequelize.referral_affiliate;

  const create = (data) =>
    referralModel.create(data, {
      include: affiliateModel,
    });

  const update = (data, referralCode) => referralModel.update(data, { where: { referralCode } });

  const findBy = (attributesArr, search) => referralModel.findOne({ attributes: attributesArr, where: search });

  const findAll = (search) =>
    referralModel.findAll({
      where: search,
      include: [{ model: affiliateModel }],
    });

  const deactivate = (referralCode) => referralModel.update({ isActive: 0 }, { where: { referralCode } });

  return {
    create,
    update,
    findBy,
    findAll,
    deactivate,
  };
});
