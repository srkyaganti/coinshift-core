const { define } = require('src/containerHelper');

module.exports = define('contactNetworkRepository', ({ sequelize }) => {
  const contactNetworkModel = sequelize.contact_network;

  const createContactNetwork = (data) => contactNetworkModel.create({ ...data, isActive: 1 });

  const findAll = (search) => contactNetworkModel.findAll({ ...search, isActive: 1 });

  const bulkCreate = (data) => contactNetworkModel.bulkCreate(data, { ignoreDuplicates: true });

  const update = async (data, id) => contactNetworkModel.update(data, { where: { id } });

  const updateByWhereClause = async (data, whereClause) => contactNetworkModel.update(data, { where: whereClause });

  return { createContactNetwork, findAll, bulkCreate, update, updateByWhereClause };
});
