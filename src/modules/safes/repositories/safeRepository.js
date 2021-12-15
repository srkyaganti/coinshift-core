import { define } from "../../../containerHelper";

module.exports = define("safeRepository", ({ sequelize }) => {
  let safeModel = sequelize["safe"];

  const create = (data) => safeModel.create(data);

  const findAllBy = (attributesArr, search) =>
    safeModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    safeModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, safeId) =>
    safeModel.update(data, { where: { id: safeId } });

  return {
    create,
    findAllBy,
    update,
    findBy,
  };
});
