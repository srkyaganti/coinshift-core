const { define } = require('src/containerHelper');
const { Multicall } = require('ethereum-multicall');

module.exports = define('getAccountBalancesMultiCall', ({ logger, config, web3, bigNumber }) => {
  const BALANCE_DECIMALS_ABI = [
    {
      constant: true,
      inputs: [{ name: '_owner', type: 'address' }],
      name: 'balanceOf',
      outputs: [{ name: 'balance', type: 'uint256' }],
      payable: false,
      stateMutability: 'view',
      type: 'function',
    },
    {
      constant: true,
      inputs: [],
      name: 'decimals',
      outputs: [{ name: '', type: 'uint8' }],
      payable: false,
      stateMutability: 'view',
      type: 'function',
    },
  ];

  const getAccountBalances = async (accounts, tokens) => {
    try {
      const networkWeb3Mapping = {};
      const networkMultiCallMapping = {};
      const networkMultiCallRequestMapping = {};

      tokens.forEach(({ networkId, address }) => {
        address = web3.toCheckSum(address);
        let rpcWeb3Instance;
        if (!networkWeb3Mapping[networkId]) {
          rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
          networkWeb3Mapping[networkId] = rpcWeb3Instance;
          networkMultiCallMapping[networkId] = new Multicall({ web3Instance: rpcWeb3Instance, tryAggregate: true });
        }

        const requests = accounts.map((account) => ({
          reference: `${account}#${networkId}#${address}`,
          contractAddress: address,
          abi: BALANCE_DECIMALS_ABI,
          calls: [
            { reference: 'balance', methodName: 'balanceOf', methodParameters: [account] },
            { reference: 'decimals', methodName: 'decimals', methodParameters: [] },
          ],
        }));

        if (!networkMultiCallRequestMapping[networkId]) {
          networkMultiCallRequestMapping[networkId] = [];
        }
        networkMultiCallRequestMapping[networkId].push(...requests);
      });

      const multiCallPromises = [];
      for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
        multiCallPromises.push(multiCall.call(networkMultiCallRequestMapping[networkId]));
      }
      const responses = await Promise.all(multiCallPromises);
      const result = {};

      responses.forEach(({ results }) => {
        Object.entries(results).forEach(([uniqueIdentifier, { callsReturnContext }]) => {
          const [account, networkId, token] = uniqueIdentifier.split('#');
          const balance = bigNumber.wrap(callsReturnContext?.[0]?.returnValues?.[0]?.hex ?? 0);
          const decimals = callsReturnContext[1].returnValues[0];

          const transformedBalance = balance
            .div(10 ** decimals)
            .decimalPlaces(18)
            .toNumber();

          if (!result[account]) {
            result[account] = {};
          }
          if (!result[account][networkId]) {
            result[account][networkId] = {};
          }
          result[account][networkId][token] = transformedBalance;
        });
      });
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
