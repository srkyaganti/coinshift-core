const { define } = require('src/containerHelper');

module.exports = define('organisationAccountRepository', ({ sequelize }) => {
  const organisationAccountModel = sequelize.organisation_account;

  const create = (data) => organisationAccountModel.create(data);

  const bulkCreate = (data) => organisationAccountModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data, attributes) => organisationAccountModel.bulkCreate(data, { updateOnDuplicate: attributes });

  const findAllBy = (attributesArr, search) =>
    organisationAccountModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    organisationAccountModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, organisationAccountId) => organisationAccountModel.update(data, { where: { id: organisationAccountId } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    bulkUpdate,
  };
});
