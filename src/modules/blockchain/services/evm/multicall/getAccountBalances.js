const { define } = require('src/containerHelper');
const { MultiCall } = require('eth-multicall');
const { isNil } = require('ramda');
const retry = require('async-retry');

module.exports = define('getAccountBalancesMultiCall', ({ logger, bigNumber, config, web3, abis }) => {
  const getAccountBalances = async (accounts, tokens) => {
    try {
      const { erc20 } = abis.evm;

      const networkWeb3Mapping = {};
      const networkMultiCallMapping = {};
      const networkMultiCallRequestMapping = {};

      // Get super tokens balances

      tokens.forEach(({ networkId, address, symbol }) => {
        address = web3.toCheckSum(address);
        let rpcWeb3Instance;
        if (Object.prototype.hasOwnProperty.call(networkWeb3Mapping, networkId)) {
          rpcWeb3Instance = networkWeb3Mapping[networkId];
        } else {
          rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
          networkWeb3Mapping[networkId] = rpcWeb3Instance;
          const multiCallContractAddress = config.networks[networkId].multiCallContract;
          networkMultiCallMapping[networkId] = new MultiCall(rpcWeb3Instance, multiCallContractAddress);
        }

        let requests = [];
        try {
          const ecr20Contract = new rpcWeb3Instance.eth.Contract(erc20, address);
          requests = accounts.map((account) => ({
            balance: ecr20Contract.methods.balanceOf(account),
            decimals: ecr20Contract.methods.decimals(),
            uniqueIdentifier: `${account}#${networkId}#${address}`,
            symbol,
          }));
        } catch (error) {
          logger.error(error);
        }

        if (Object.prototype.hasOwnProperty.call(networkMultiCallRequestMapping, networkId)) {
          networkMultiCallRequestMapping[networkId].push(...requests);
        } else {
          networkMultiCallRequestMapping[networkId] = [...requests];
        }
      });

      const multiCallPromises = [];
      for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
        multiCallPromises.push(
          retry(() => multiCall.all([networkMultiCallRequestMapping[networkId]]), {
            retries: 3,
          })
        );
      }
      const multiCallResponse = await Promise.all(multiCallPromises);
      const result = {};
      const accountBalances = multiCallResponse.flat(2);
      for (const accountBalance of accountBalances) {
        const { uniqueIdentifier } = accountBalance;
        let { balance, decimals } = accountBalance;
        const [account, networkId, token] = uniqueIdentifier.split('#');
        if (isNil(decimals) && isNil(balance)) {
          const rpcWeb3Instance = networkWeb3Mapping[networkId];
          balance = await rpcWeb3Instance.eth.getBalance(account);
          decimals = 18;
        }
        const transformedBalance =
          decimals > 0
            ? bigNumber
                .div(balance, 10 ** decimals)
                .decimalPlaces(18)
                .toNumber()
            : bigNumber.wrap(balance).decimalPlaces(18).toNumber();
        if (result?.[account]) {
          if (!result?.[account]?.[networkId]) {
            result[account][networkId] = {};
          }
          result[account][networkId][token] = transformedBalance;
        } else {
          result[account] = {
            [networkId]: { [token]: transformedBalance },
          };
        }
      }
      return result;
    } catch (error) {
      logger.error(`Error while getting balance of ${JSON.stringify(accounts)}`, error);
      throw error;
    }
  };

  return {
    getAccountBalances,
  };
});
