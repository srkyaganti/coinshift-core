const { define } = require("src/containerHelper");

module.exports = define("getAccountBalancesMultiCall", ({ logger, config, constants, networkTokensService, web3, abis }) => {
  const _getAccountBalances = async (accounts, tokens) => {
    try {
      const { erc20Abi } = abis;
      const { MultiCall } = require('eth-multicall');

      const networkWeb3Mapping = {};
      const networkMultiCallMapping = {};
      const networkMultiCallRequestMapping = {};

      tokens.forEach(({ networkId, address }) => {
        let rpcWeb3Instance;
        if (networkWeb3Mapping.hasOwnProperty(networkId)) {
          rpcWeb3Instance = networkWeb3Mapping[networkId];
        } else {
          rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

          networkWeb3Mapping[networkId] = rpcWeb3Instance;

          const multiCallContractAddress = config.multiCallContract[networkId];
          networkMultiCallMapping[networkId] = new MultiCall(rpcWeb3Instance, multiCallContractAddress);
        }

        const ecr20Contract = new rpcWeb3Instance.eth.Contract(erc20Abi, address);

        const requests = accounts.map(account => ({
          balance: ecr20Contract.methods.balanceOf(account),
          decimals: ecr20Contract.methods.decimals(),
          uniqueIdentifier: `${account}#${networkId}#${address}`
        }));

        if (networkMultiCallRequestMapping.hasOwnProperty(networkId)) {
          networkMultiCallRequestMapping[networkId].push(...requests);
        } else {
          networkMultiCallRequestMapping[networkId] = [...requests];
        }
      });

      const multiCallPromises = [];
      for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
        multiCallPromises.push(multiCall.all([networkMultiCallRequestMapping[networkId]]));
      }
      const multiCallResponse = await Promise.all(multiCallPromises);

      const result = {};
      const BN = web3.web3.utils.BN;

      multiCallResponse
        .flat(2)
        .forEach(({ uniqueIdentifier, balance, decimals }) => {
          const [account, networkId, token] = uniqueIdentifier.split('#');

          const balanceBn = new BN(balance);
          const decimalsBn = new BN(decimals);
          const transformedBalance = balanceBn.div(decimalsBn).toNumber();

          if (result.hasOwnProperty(account)) {
            result[account][networkId][token] = transformedBalance;
          } else {
            result[account] = { [networkId]: { [token]: transformedBalance }}
          }
        });

      return result;
    } catch (error) {
      logger.error(error);
      throw error;
    }
  }

  const getAccountBalances = async (accounts) => {
    //get tokens from tokens db
    //call _getAccountBalances with accounts and tokens that we support
    //return the response from _getAccountBalances
    //TODO: continue on this when tokens service is finished by Vikram
  }

  return {
    getTokenDecimals
  };
});
