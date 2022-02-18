const { define } = require('src/containerHelper');

module.exports = define('userCodeRepository', ({ sequelize }) => {
  const userCodeModel = sequelize.user_code;

  const create = (data) => userCodeModel.create(data);

  const update = (code) => userCodeModel.update({ isActive: 0 }, { where: { code } });

  const findBy = (attributesArr, search) => userCodeModel.findOne({ attributes: attributesArr, where: search });

  return { create, update, findBy };
});
