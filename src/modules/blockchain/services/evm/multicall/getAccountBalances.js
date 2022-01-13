const { define } = require('src/containerHelper');
const { MultiCall } = require('eth-multicall');

module.exports = define(
  'getAccountBalancesMultiCall',
  ({ logger, config, web3, abis }) => {
    const getAccountBalances = async (accounts, tokens) => {
      try {
        const { erc20 } = abis.evm;

        const networkWeb3Mapping = {};
        const networkMultiCallMapping = {};
        const networkMultiCallRequestMapping = {};

        tokens.forEach(({ networkId, address, symbol }) => {
          let rpcWeb3Instance;
          if (
            Object.prototype.hasOwnProperty.call(networkWeb3Mapping, networkId)
          ) {
            rpcWeb3Instance = networkWeb3Mapping[networkId];
          } else {
            rpcWeb3Instance = web3.getRpcWeb3Instance(
              config.networks[networkId].networkRpcUrl
            );

            networkWeb3Mapping[networkId] = rpcWeb3Instance;
            const multiCallContractAddress =
              config.networks[networkId].multiCallContract;
            networkMultiCallMapping[networkId] = new MultiCall(
              rpcWeb3Instance,
              multiCallContractAddress
            );
          }

          const ecr20Contract = new rpcWeb3Instance.eth.Contract(
            erc20,
            address
          );

          const requests = accounts.map((account) => ({
            balance: ecr20Contract.methods.balanceOf(account),
            decimals: ecr20Contract.methods.decimals(),
            uniqueIdentifier: `${account}#${networkId}#${address}`,
            symbol,
          }));

          if (
            Object.prototype.hasOwnProperty.call(
              networkMultiCallRequestMapping,
              networkId
            )
          ) {
            networkMultiCallRequestMapping[networkId].push(...requests);
          } else {
            networkMultiCallRequestMapping[networkId] = [...requests];
          }
        });

        const multiCallPromises = [];
        for (const [networkId, multiCall] of Object.entries(
          networkMultiCallMapping
        )) {
          multiCallPromises.push(
            multiCall.all([networkMultiCallRequestMapping[networkId]])
          );
        }
        const multiCallResponse = await Promise.all(multiCallPromises);

        const result = {};
        const { BN } = web3.web3.utils;

        multiCallResponse
          .flat(2)
          .forEach(({ uniqueIdentifier, balance, decimals }) => {
            const [account, networkId, token] = uniqueIdentifier.split('#');
            if (decimals > 0) {
              const balanceBn = new BN(balance);
              const decimalsBn = new BN(decimals);
              const transformedBalance = balanceBn.div(decimalsBn).toString();

              if (Object.prototype.hasOwnProperty.call(result, account)) {
                result[account][networkId][token] = transformedBalance;
              } else {
                result[account] = {
                  [networkId]: { [token]: transformedBalance },
                };
              }
            }
          });

        return result;
      } catch (error) {
        logger.error(
          `Error while getting balance of ${JSON.stringify(accounts)}`,
          error
        );
        throw error;
      }
    };

    return {
      getAccountBalances,
    };
  }
);
