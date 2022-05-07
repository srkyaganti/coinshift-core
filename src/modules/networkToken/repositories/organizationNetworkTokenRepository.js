const { define } = require('src/containerHelper');

module.exports = define('organizationNetworkTokenRepository', ({ sequelize }) => {
  const organizationNetworkTokenModel = sequelize.organization_network_token;

  const create = (data) => organizationNetworkTokenModel.create(data);

  const bulkCreate = (data) => organizationNetworkTokenModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data) =>
    organizationNetworkTokenModel.bulkCreate(data, {
      updateOnDuplicate: ['networkTokenId', 'organizationId'],
    });

  const findAllBy = (attributesArr, search, options = {}) =>
    organizationNetworkTokenModel.findAll({
      attributes: attributesArr,
      where: search,
      ...options,
    });

  const findAll = (attributesArr, filters) =>
    organizationNetworkTokenModel.findAll({
      attributes: attributesArr,
      where: filters,
    });

  const findBy = (attributesArr, search) =>
    organizationNetworkTokenModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, uuid) =>
    organizationNetworkTokenModel.update(data, {
      where: { id: uuid },
    });

  const updateBy = (data, whereClause) =>
    organizationNetworkTokenModel.update(data, {
      where: whereClause,
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findAll,
    updateBy,
    bulkUpdate,
  };
});
