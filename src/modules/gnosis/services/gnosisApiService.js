const { define } = require('src/containerHelper');
const { intersection } = require('ramda');

module.exports = define(
  'gnosisApiService',
  ({
    logger,
    constants: {
      networkTypes: { EVM },
      ENS_NOT_FOUND,
      networkIds: supportedNetworkIds,
      gnosisApis,
    },
    CustomError,
    httpClient,
    web3,
    config,
  }) => {
    const getOwnerSafes = async ({ owners, networkIds }) => {
      try {
        logger.info(`getsafeOwners ${JSON.stringify({ owners, networkIds })}`);
        if (!owners) {
          logger.error('owner is required');
          return [];
        }

        owners = Array.isArray(owners) ? owners : [owners];

        let eligibleNetworkIds;

        if (networkIds) {
          networkIds = (Array.isArray(networkIds) ? networkIds : [networkIds]).map(parseInt);
          eligibleNetworkIds = intersection(supportedNetworkIds[EVM], networkIds);
          if (eligibleNetworkIds.length < networkIds.length) {
            logger.error('networkIds are not supported');
            return [];
          }
        } else {
          eligibleNetworkIds = supportedNetworkIds[EVM];
        }

        if (config.env === 'production') {
          eligibleNetworkIds = eligibleNetworkIds.filter((networkId) => ![4, 5].includes(networkId));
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

        return (await Promise.all(requests)).filter((e) => e.success);
      } catch (error) {
        logger.error(error);
        return [];
      }
    };

    const getAddressFromENS = async ({ ens, networkId }) => {
      try {
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const safeAddress = await web3RpcInstance.eth.ens.getAddress(ens);
        return { address: safeAddress };
      } catch (err) {
        const message = err.message ? err.message : `Something went wrong while fecthing address from ENS :: ${ens}`;
        logger.error(`Something went wrong while fecthing address from ENS ${ens}`, err);
        throw new CustomError(ENS_NOT_FOUND.code, ENS_NOT_FOUND.code.status, message);
      }
    };

    const bulkGetAddressFromENS = async (body) => {
      try {
        const { ensArr, networkId } = body;
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const result = [];
        const resolvedAddresses = ensArr.map(async (ensItem) => ({
          [`${ensItem}`]: await web3RpcInstance.eth.ens.getAddress(ensItem),
        }));
        const addressList = await Promise.allSettled(resolvedAddresses);
        addressList.forEach((item, index) => {
          let address = '';
          const ens = ensArr[index];
          if (item.value) {
            [address] = Object.values(item.value);
          }
          const addressObj = {
            address,
            status: item.status === 'fulfilled',
          };
          result.push({ [`${ens}`]: addressObj });
        });
        return result;
      } catch (err) {
        const message = err.message ? err.message : `Something went wrong while fecthing addresses`;
        logger.error(`Something went wrong while fecthing addresses`, err);
        throw new CustomError(ENS_NOT_FOUND.code, ENS_NOT_FOUND.code.status, message);
      }
    };

    return {
      getOwnerSafes,
      getAddressFromENS,
      bulkGetAddressFromENS,
    };
  }
);
