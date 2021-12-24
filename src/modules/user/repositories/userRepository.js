const { define } = require('src/containerHelper');

module.exports = define('userRepository', ({ sequelize }) => {
  let userModel = sequelize['user'];
  let userAdditionalInfoModel = sequelize['user_additional_info'];

  const create = (data) =>
    userModel.create(data, {
      include: userAdditionalInfoModel,
    });

  const bulkCreate = (data) =>
    userModel.bulkCreate(data, {
      include: {
        model: userAdditionalInfoModel,
        ignoreDuplicates: true,
      },
      ignoreDuplicates: true,
    });

  const findAllBy = (attributesArr, search) =>
    userModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    userModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, userId) =>
    userModel.update(data, { where: { id: userId } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
  };
});
