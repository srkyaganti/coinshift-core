const { define } = require('src/containerHelper');

module.exports = define('affiliateRepository', ({ sequelize }) => {
  const affiliateModel = sequelize.referral_affiliate;

  const findOrCreate = (whereClause, data) => affiliateModel.findOrCreate({ where: whereClause, defaults: data });

  const findAll = (search) =>
    affiliateModel.findAll({
      where: { ...search },
    });

  return {
    findAll,
    findOrCreate,
  };
});
