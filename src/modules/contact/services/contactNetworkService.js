const { define } = require('src/containerHelper');

module.exports = define('contactNetworkService', ({ contactNetworkRepository }) => {
  const updateByWhereClause = async (body) => {
    const { contactId, networkId, data } = body;
    if (contactId && networkId) {
      const { contactId, networkId, data } = body;
      return contactNetworkRepository.updateContactNetwork(data, { contactId, networkId });
    }
  };

  const createContactNetwork = async (contactNetworkData) => contactNetworkRepository.createContactNetwork(contactNetworkData);

  const bulkContactNetwork = async (contactId, networkIds) => {
    const contactNetworkArr = [];
    for (const networkId of networkIds) {
      contactNetworkArr.push({ contactId, networkId });
    }
    await contactNetworkRepository.bulkCreate(contactNetworkArr);
  };

  const getContactNetwork = async (contactId) => {
    const contactNetworks = await contactNetworkRepository.findAll({ contactId });
    if (!contactNetworks) {
      return [];
    }
    const sanitizedContactNetwork = new Map();
    for (const contactNetwork of contactNetworks) {
      if (sanitizedContactNetwork.has(contactNetwork.contactId)) {
        const tempContactNetwork = sanitizedContactNetwork.get(contactNetwork.contactId);
        tempContactNetwork.push({ networkId: contactNetwork.networkId, isActive: contactNetwork.isActive });
        sanitizedContactNetwork.set(contactNetwork.contactId, tempContactNetwork);
      } else {
        sanitizedContactNetwork.set(contactNetwork.contactId, [{ networkId: contactNetwork.networkId, isActive: contactNetwork.isActive }]);
      }
    }
    return sanitizedContactNetwork;
  };

  return {
    bulkContactNetwork,
    createContactNetwork,
    getContactNetwork,
    updateByWhereClause,
  };
});
