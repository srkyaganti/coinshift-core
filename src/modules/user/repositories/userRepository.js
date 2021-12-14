import { define } from "../../../containerHelper";

module.exports = define("userRepository", ({ sequelize }) => {
  let userModel = sequelize["user"];

  const create = (data) => userModel.create(data);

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

  const update = (data) => userModel.update(data);

  return {
    create,
    findAllBy,
    update,
    findBy
  };
});
