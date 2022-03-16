const { omit, difference } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('contactNetworkService', ({ contactNetworkRepository }) => {
  const updateContactNetwork = async (body, contactNetworkId) => {
    // TODO
    return contactNetworkRepository.updateContactNetwork(body, contactNetworkId);
  };

  const createContactNetwork = async (contactNetworkData) => {
    return contactNetworkRepository.createContactNetwork(contactNetworkData);
  };

  const findOrCreateContactNetwork = async ({ contactId, networkId }) => {
    let contactNetwork = await contactNetworkRepository.findByContactIdNetworkId(contactId, networkId);
    if (!contactNetwork) {
      contactNetwork = await createContactNetwork({ contactId, networkId });
    }
    contactNetwork = contactNetwork.get({ plain: true });
    return contactNetwork;
  };

  return {
    findOrCreateContactNetwork,
    updateContactNetwork,
    createContactNetwork,
  };
});
