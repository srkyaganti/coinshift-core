const { define } = require('src/containerHelper');

module.exports = define('biconomyService', ({ httpClient, logger, config, utils }) => {
  const getResubmittedTransactionHash = async ({ networkId, transactionHash }) => {
    try {
      const response = await httpClient.get({
        url: `https://api.biconomy.io/api/v1/meta-tx/resubmitted`,
        data: {
          networkId,
          transactionHash,
        },
      });

      if (response.status === 200) {
        return response.data.newHash;
      }
      logger.error(`Failed to get resubmitted transactionHash with message: ${response.message}`);
      // TODO: throw custom error
      throw new Error(`Failed to get resubmitted transactionHash with message: ${response.message}`);
    } catch (error) {
      logger.error(`Failed to get resubmitted transactionHash`);
      // TODO: throw custom error
      throw new Error(`Failed to get resubmitted transactionHash`);
    }
  };

  // source: https://ethereum.stackexchange.com/questions/67232/how-to-wait-until-transaction-is-confirmed-web3-js
  const getTransactionReceiptMined = async ({ transactionHash, networkId, web3 }) => {
    const timeout = config.networks[networkId].pollTimeInMs;

    await utils.sleep(timeout);

    const transactionReceiptAsync = async (resolve, reject) => {
      logger.info(`fetching getTransactionReceipt for ${transactionHash}`);
      try {
        const receipt = await web3.eth.getTransactionReceipt(transactionHash);
        if (receipt == null) {
          transactionHash = await getResubmittedTransactionHash({ networkId, transactionHash });
          setTimeout(() => transactionReceiptAsync(resolve, reject), timeout);
        } else {
          resolve(receipt);
        }
      } catch (error) {
        logger.error(error);
        reject(error);
      }
    };

    return new Promise(transactionReceiptAsync);
  };

  const pushMetaTransaction = async ({ txData, apiId, apiKey }) => {
    try {
      const { to, from, params, gasLimit } = txData;

      const response = await httpClient.post({
        url: `https://api.biconomy.io/api/v2/meta-tx/native`,
        data: {
          to,
          from,
          params,
          apiId,
          gasLimit,
        },
        headers: {
          'x-api-key': apiKey,
        },
      });

      if (response.status === 200 && response.data) {
        return response.data.txHash;
      }
      logger.error(`Failed to submit meta transaction with data :: ${JSON.stringify(txData)}`);

      // TODO: change this to custom error
      throw new Error(`Error in creating proxy address`);
    } catch (error) {
      logger.error(error);
      // TODO: change this to custom error
      throw new Error(`Error in creating proxy address`);
    }
  };

  const whitelistAddresses = async ({ authToken, addresses }) => {
    try {
      const response = await httpClient.post({
        url: `https://api.biconomy.io/api/v1/dapp/whitelist/proxy-contracts`,
        data: {
          addresses,
        },
        headers: {
          authorization: `User: ${authToken}`,
        },
      });

      if (response.status === 200 && response.data) {
        logger.info(`Addresses whitelisted successfully`);
        return response.data.code;
      }
      logger.error(`Error in whitelisting addresses with status code: ${response.status}`);
      // TODO: throw custom error
      throw new Error(`Error in whitelisting addresses`);
    } catch (error) {
      logger.error(error);
      // TODO: throw custom error
      throw new Error(`Error in whitelisting proxy address`);
    }
  };

  const whitelistDestinationAddresses = async ({ authToken, addresses }) => {
    try {
      const response = await httpClient.post({
        url: `https://api.biconomy.io/api/v1/dapp/whitelist/destination`,
        data: {
          destinationAddresses: addresses,
        },
        headers: {
          authorization: `User: ${authToken}`,
        },
      });

      if (response.status === 200 && response.data) {
        return response.data.code;
      }
      logger.error(`Error in whitelisting destination addresses with status code: ${response.status}`);
      // TODO: throw custom error
      throw new Error(`Error in whitelisting destination addresses`);
    } catch (error) {
      logger.error(error);
      // TODO: throw custom error
      throw new Error(`Error in whitelisting proxy address`);
    }
  };

  const checkMetaTxLimits = async ({ apiKey, apiId, address }) => {
    try {
      const response = await httpClient.get({
        url: `https://api.biconomy.io/api/v1/dapp/checkLimits?userAddress`,
        data: {
          userAddress: address,
          apiId,
        },
        headers: {
          'x-api-key': apiKey,
        },
      });

      if (response.status === 200 && response.data) {
        logger.info(response.data);
        return response.data;
      }
      logger.error(`Error in getting meta transaction limits for address: ${address}`);
      // TODO: throw custom error
      throw new Error(`Error in getting meta transaction limits for address: ${address}`);
    } catch (error) {
      logger.error(error);
      // TODO: throw custom error
      throw new Error(`Error in getting meta transaction limits for address: ${address}`);
    }
  };

  return {
    whitelistDestinationAddresses,
    whitelistSafeAddresses: whitelistAddresses,
    pushMetaTransaction,
    checkMetaTxLimits,
    getTransactionReceiptMined,
  };
});
