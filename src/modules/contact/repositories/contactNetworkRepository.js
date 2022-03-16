const { define } = require('src/containerHelper');

module.exports = define('contactNetworkRepository', ({ sequelize }) => {
  const contactNetworkModel = sequelize.contact_network;

  const createContactNetwork = (data) => contactNetworkModel.create({ ...data, recordStatus: 1 });

  const findByContactIdNetworkId = () => contactNetworkModel.findOne({ attributes: attributesArr, where: search });

  const updateContactNetwork = (data, contactNetworkId) => contactModel.update(data, { where: { id: contactNetworkId } });

  return { createContactNetwork, updateContactNetwork, findByContactIdNetworkId };
});
