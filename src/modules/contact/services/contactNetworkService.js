const { define } = require('src/containerHelper');

module.exports = define('contactNetworkService', ({ contactNetworkRepository }) => {
  const updateContactNetwork = async (body, contactNetworkId) =>
    // TODO
    contactNetworkRepository.updateContactNetwork(body, contactNetworkId);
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
    updateContactNetwork,
    createContactNetwork,
    getContactNetwork,
  };
});
