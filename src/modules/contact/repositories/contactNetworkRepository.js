const { define } = require('src/containerHelper');

module.exports = define('contactNetworkRepository', ({ sequelize }) => {
  const contactNetworkModel = sequelize.contact_network;

  const createContactNetwork = (data) => contactNetworkModel.create({ ...data, isActive: 1 });

  const findAll = (search) => contactNetworkModel.findAll({ where: { ...search, isActive: 1 } });

  const findAllBy = (attributesArr, search) => contactNetworkModel.findAll({ attributes: attributesArr, where: search });

  const bulkCreate = (data) => contactNetworkModel.bulkCreate(data, { ignoreDuplicates: true });

  const update = async (data, id) => contactNetworkModel.update(data, { where: { id } });

  const updateByWhereClause = async (data, whereClause) => contactNetworkModel.update(data, { where: whereClause });

  const findByWhereClause = async (whereClause) => contactNetworkModel.findAll({ where: whereClause });

  return { createContactNetwork, findAll, bulkCreate, update, updateByWhereClause, findByWhereClause, findAllBy };
});
