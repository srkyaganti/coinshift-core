const { define } = require('src/containerHelper');

module.exports = define('organisationAccountRepository', ({ sequelize }) => {
  const organisationAccountModel = sequelize.organisation_account;
  const accountModel = sequelize.account;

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

  const findAllByWithAccountDetails = async (attributesArr, search) =>
    organisationAccountModel.findAll({
      attributes: attributesArr,
      where: search,
      include: {
        model: accountModel,
        attributes: ['networkId', 'accountAddress', 'source'],
      },
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    bulkUpdate,
    findAllByWithAccountDetails,
  };
});
