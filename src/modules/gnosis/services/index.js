const { define } = require('src/containerHelper');
const { intersection } = require('ramda');

module.exports = define('gnosisApiService', ({ logger, constants: { networkIds: supportedNetworkIds, gnosisApis }, httpClient }) => {
  const getOwnerSafes = async ({ owners, networkIds }) => {
    logger.info('running gnosisApiService - getOwnerSafes');
    if (!owners) throw new Error('owner is required');
    owners = Array.isArray(owners) ? owners : [owners];

    let eligibleNetworkIds;

    if (networkIds) {
      networkIds = (Array.isArray(networkIds) ? networkIds : [networkIds]).map(parseInt);
      eligibleNetworkIds = intersection(supportedNetworkIds, networkIds);
    } else {
      eligibleNetworkIds = supportedNetworkIds;
    }

    const requests = eligibleNetworkIds
      .map((networkId) =>
        owners.map(async (owner) => {
          try {
            const url = `${gnosisApis[networkId]}/owners/${owner}/safes/`;
            const response = await httpClient.get({ url, headers: { accept: 'application/json' }, options: { timeout: 5000 } });
            if (response.status !== 200) {
              return { owner, networkId, error: `request failed with status ${response.status}` };
            }
            return { owner, networkId, safes: response?.data?.safes || [] };
          } catch (error) {
            logger.error(`Error when fetching safes for owner: ${owner} on networkId: ${networkId}`, error);
            return { owner, networkId, error };
          }
        })
      )
      .flat(1);

    const responses = await Promise.allSettled(requests);
    console.log(responses);
  };

  return {
    getOwnerSafes,
  };
});
