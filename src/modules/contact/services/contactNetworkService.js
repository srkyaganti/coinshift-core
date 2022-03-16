const { define } = require('src/containerHelper');

module.exports = define('contactNetworkService', ({ contactNetworkRepository }) => {
  const updateContactNetwork = async (body, contactNetworkId) =>
    // TODO
    contactNetworkRepository.updateContactNetwork(body, contactNetworkId);
  const createContactNetwork = async (contactNetworkData) => contactNetworkRepository.createContactNetwork(contactNetworkData);

  const findOrCreateContactNetwork = async ({ contactId, networkId }) => {
    let contactNetwork = await contactNetworkRepository.findByContactIdNetworkId(contactId, networkId);
    if (!contactNetwork) {
      contactNetwork = await createContactNetwork({ contactId, networkId });
    }
    contactNetwork = contactNetwork.get({ plain: true });
    return contactNetwork;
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
    console.log(sanitizedContactNetwork);
    return sanitizedContactNetwork;
  };

  return {
    findOrCreateContactNetwork,
    updateContactNetwork,
    createContactNetwork,
    getContactNetwork,
  };
});
