const { define } = require('src/containerHelper');

module.exports = define('roleMasterRepository', ({ sequelize }) => {
  const roleMasterModel = sequelize.role_master;

  const create = (data) => roleMasterModel.create(data);

  const findAllBy = (attributesArr, search) =>
    roleMasterModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    roleMasterModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, userId) => roleMasterModel.update(data, { where: { id: userId } });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
