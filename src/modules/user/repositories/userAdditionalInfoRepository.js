const { define } = require("../../../containerHelper");

module.exports = define("userAdditionalInfoRepository", ({ sequelize }) => {
  let userAdditionalInfoModel = sequelize["user_additional_info"];

  const create = (data) => userAdditionalInfoModel.create(data);

  const findAllBy = (attributesArr, search) =>
    userAdditionalInfoModel.findAll({
      attributes: attributesArr,
      where: search,
    });

    const findBy = (attributesArr, search) =>
    userAdditionalInfoModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, userId) => userAdditionalInfoModel.update(data, { where: { userId }});

  return {
    create,
    findAllBy,
    update,
    findBy
  };
});
