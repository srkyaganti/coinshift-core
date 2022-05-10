const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('organizationNetworkTokenRepository', ({ sequelize }) => {
  const organisationNetworkTokenModel = sequelize.organisation_network_token;
  const networkTokenModel = sequelize.network_token;

  const create = (data) => organisationNetworkTokenModel.create(data);

  const bulkCreate = (data) => organisationNetworkTokenModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data) =>
    organisationNetworkTokenModel.bulkCreate(data, {
      updateOnDuplicate: ['networkTokenId', 'organizationId'],
    });

  const findAllBy = (attributesArr, search, options = {}) =>
    organisationNetworkTokenModel.findAll({
      attributes: attributesArr,
      where: search,
      ...options,
    });

  const findAll = (attributesArr, filters) =>
    organisationNetworkTokenModel.findAll({
      attributes: attributesArr,
      where: filters,
    });

  const findBy = (attributesArr, search) =>
    organisationNetworkTokenModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, uuid) =>
    organisationNetworkTokenModel.update(data, {
      where: { id: uuid },
    });

  const updateBy = (data, whereClause) =>
    organisationNetworkTokenModel.update(data, {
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
