const { define } = require("../../../containerHelper");

module.exports = define("userRepository", ({ sequelize }) => {
  let userModel = sequelize["user"];
  let userAdditionalInfoModel = sequelize["user_additional_info"];

  const create = (data) => userModel.create(data, {
    include: userAdditionalInfoModel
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

  const update = (data, userId) => userModel.update(data, { where: { id: userId }});

  return {
    create,
    findAllBy,
    update,
    findBy
  };
});
