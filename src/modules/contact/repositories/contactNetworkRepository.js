const { define } = require('src/containerHelper');

module.exports = define('contactNetworkRepository', ({ sequelize }) => {
  const contactNetworkModel = sequelize.contact_network;

  const createContactNetwork = (data) => contactNetworkModel.create({ ...data, isActive: 1 });

  const findAll = (search) => contactNetworkModel.findAll({ ...search, isActive: 1 });

  return { createContactNetwork, findAll };
});
