const { define } = require('src/containerHelper');

module.exports = define('organisationRepository', ({ sequelize }) => {
  const organisationModel = sequelize.organisation;

  const create = (data) => organisationModel.create(data);

  const bulkCreate = (data) => organisationModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    organisationModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    organisationModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, organisationId) => organisationModel.update(data, { where: { id: organisationId } });

  const findCount = () =>
    organisationModel.count({
      where: { isActive: true },
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findCount,
  };
});
