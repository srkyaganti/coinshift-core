const { define } = require('src/containerHelper');
const { intersection } = require('ramda');

module.exports = define(
  'gnosisApiService',
  ({
    logger,
    constants: {
      networkTypes: { EVM },
      networkIds: supportedNetworkIds,
      gnosisApis,
    },
    httpClient,
    web3,
    config,
  }) => {
    const estimateGas = async ({ safeAddress, to, value, data, operation, networkId }) => {
      const baseGas = 100000;
      const lastUsedNonce = null;
      const estimateResponse = await httpClient.post({
        url: `${gnosisApis[parseInt(networkId, 10)]}/safes/${safeAddress}/multisig-transactions/estimations/`,
        data: { safe: safeAddress, to, value, data, operation },
        headers: { 'content-type': 'application/json' },
      });

      const { safeTxGas } = await estimateResponse.data;
      return { safeTxGas, baseGas, lastUsedNonce };
    };

    const getOwnerSafes = async ({ owners, networkIds }) => {
      logger.info(`getsafeOwners ${JSON.stringify({ owners, networkIds })}`);
      if (!owners) throw new Error('owner is required');
      owners = Array.isArray(owners) ? owners : [owners];

      let eligibleNetworkIds;

      if (networkIds) {
        networkIds = (Array.isArray(networkIds) ? networkIds : [networkIds]).map(parseInt);
        eligibleNetworkIds = intersection(supportedNetworkIds[EVM], networkIds);
        if (eligibleNetworkIds.length < networkIds.length) {
          throw new Error('networkIds are not supported');
        }
      } else {
        eligibleNetworkIds = supportedNetworkIds[EVM];
      }

      const requests = eligibleNetworkIds
        .map((networkId) =>
          owners.map(async (owner) => {
            try {
              const url = `${gnosisApis[networkId]}/owners/${owner}/safes/`;
              const response = await httpClient.get({ url, headers: { accept: 'application/json' }, options: { timeout: 10000 } });
              if (response.status !== 200) {
                return { success: false, owner, networkId, error: `request failed with status ${response.status}` };
              }
              return { success: true, owner, networkId, safes: response?.data?.safes || [] };
            } catch (error) {
              logger.error(`Error when fetching safes for owner: ${owner} on networkId: ${networkId}`, error);
              return { success: false, owner, networkId, error };
            }
          })
        )
        .flat(1);

      return Promise.all(requests);
    };

    const getAddressFromENS = async ({ ens, networkId }) => {
      if (ens && networkId) {
        try {
          const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
          const safeAddress = await web3RpcInstance.eth.ens.getAddress(ens);
          return { safeAddress };
        } catch (err) {
          logger.error(`Something went wrong while fecthing address from ENS ${ens}`, err);
          throw new Error(`Something went wrong while fecthing address from ENS ${ens}`);
        }
      }
      logger.error(`ENS : ${ens} or networkId : ${networkId} is missing`);
      throw new Error(`ENS : ${ens} or networkId : ${networkId} is missing`);
    };

    return {
      getOwnerSafes,
      estimateGas,
      getAddressFromENS,
    };
  }
);
