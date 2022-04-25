const { define } = require('src/containerHelper');
const { difference } = require('ramda');

module.exports = define('contactNetworkService', ({ contactNetworkRepository }) => {
  const updateByWhereClause = async (body) => {
    const { contactId, networkId, data } = body;
    if (contactId && networkId) {
      contactNetworkRepository.updateByWhereClause(data, { contactId, networkId });
    }
  };

  const findByWhereClause = async (whereClause) => contactNetworkRepository.findByWhereClause(whereClause);

  const findAllNetworksByContactId = async (contactId) => contactNetworkRepository.findAllBy(['id', 'networkId'], { contactId, isActive: 1 });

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

  const createOrUpdateContactNetworks = async (networkIds, contactId) =>
    Promise.all(
      networkIds.map(async (networkId) => {
        const data = {
          isActive: true,
        };
        const foundContactNetworks = await findByWhereClause({ contactId, networkId });
        if (foundContactNetworks && foundContactNetworks.length) {
          return updateByWhereClause({ data, contactId, networkId });
        }
        return createContactNetwork({ contactId, networkId });
      })
    );

  const deActiveMultiContactNetwork = async (networkIds, contactId) =>
    Promise.all(
      networkIds.map(async (networkId) => {
        const data = {
          isActive: false,
        };
        await updateByWhereClause({ data, contactId, networkId });
      })
    );

  const addOrUpdateContactNetworkMapping = async (networkIds, contactId) => {
    const allMappedNetworks = await findAllNetworksByContactId(contactId);
    let allMappedNetworkIds = [];
    if (allMappedNetworks && allMappedNetworks.length) {
      allMappedNetworkIds = allMappedNetworks.map((mappedNetwork) => mappedNetwork.networkId);
    }
    const deletedNetworkIds = difference(allMappedNetworkIds, networkIds);
    const addedNetworkIds = difference(networkIds, allMappedNetworkIds);
    if (addedNetworkIds && addedNetworkIds.length) {
      await createOrUpdateContactNetworks(addedNetworkIds, contactId);
    }
    if (deletedNetworkIds && deletedNetworkIds.length) {
      await deActiveMultiContactNetwork(deletedNetworkIds, contactId);
    }
  };

  return {
    bulkContactNetwork,
    createContactNetwork,
    getContactNetwork,
    updateByWhereClause,
    findByWhereClause,
    createOrUpdateContactNetworks,
    deActiveMultiContactNetwork,
    findAllNetworksByContactId,
    addOrUpdateContactNetworkMapping,
  };
});
