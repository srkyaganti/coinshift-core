const { define } = require('src/containerHelper');

const { define } = require('src/containerHelper');

module.exports = define(
  'getTokenDecimalsMultiCall',
  ({ logger, config, web3 }) => {
    const getTokenDecimals = async (tokens) => {
      try {
        const erc20Abi = require('../abis/erc20.json');
        const Web3 = require('web3');
        const { MultiCall } = require('eth-multicall');
        //TODO: move config to src and enable IoC on it

        const networkWeb3Mapping = {};
        const networkMultiCallMapping = {};
        const networkMultiCallRequestMapping = {};

        tokens.forEach(({ networkId, address }) => {
          let web3;
          if (networkWeb3Mapping.hasOwnProperty(networkId)) {
            web3 = networkWeb3Mapping[networkId];
          } else {
            web3 = new Web3(
              new Web3.providers.HttpProvider(
                config.networks[networkId].networkRpcUrl
              )
            );

            networkWeb3Mapping[networkId] = web3;

            const multiCallContract = config.multiCallContract[networkId];
            networkMultiCallMapping[networkId] = new MultiCall(
              web3,
              multiCallContract
            );
          }

          const ecr20Contract = new web3.eth.Contract(erc20Abi, address);

          const tokenRequest = {
            decimals: ecr20Contract.methods.decimals(),
            uniqueIdentifier: `${networkId}-${address}`,
          };

          if (networkMultiCallRequestMapping.hasOwnProperty(networkId)) {
            networkMultiCallRequestMapping[networkId].push(tokenRequest);
          } else {
            networkMultiCallRequestMapping[networkId] = [tokenRequest];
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

        return multiCallResponse
          .flat(2)
          .map(({ uniqueIdentifier, decimals }) => {
            const [networkId, address] = uniqueIdentifier.split('#');
            return { networkId: parseInt(networkId), address, decimals };
          });
      } catch (error) {
        logger.error(error);
        throw error;
      }
    };

    return {
      getTokenDecimals,
    };
  }
);
