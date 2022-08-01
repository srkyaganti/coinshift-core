const { define } = require('src/containerHelper');

module.exports = define(
  'streamPayoutUtilService',
  ({
    streamPayoutRepository,
    config,
    abis: {
      evm: { constantFlowAgreement: cfaABI },
    },
    constants: { STREAMING, RUNTIME_ERROR, STREAM_EXIST_IN_BLOCKCHAIN, STREAM_EXIST_IN_COINSHIFT, UNABLE_TO_PROCESS },
    web3,
    transactionRepository,
    userAccountOrgUtilService,
    CustomError,
  }) => {
    const createStreamPayout = (data) => streamPayoutRepository.create(data);

    const findStreamPayout = (whereClause) =>
      streamPayoutRepository.findLatestBy(['id', 'streamedAmount', 'createdAt', 'updatedAt', 'startStreamTimeStamp'], whereClause);

    const findStreamPayoutBy = (attr, whereClause) => streamPayoutRepository.findBy(attr, whereClause);

    const findAllStreamPayoutBy = (attr, whereClause) => streamPayoutRepository.findAllBy(attr, whereClause);

    const updateStreamPayout = (data, whereClause) => streamPayoutRepository.update(data, whereClause);

    const getFlow = async ({ operation, accountAddress }) => {
      const { cfaAddress } = STREAMING?.[operation.details.networkId] ?? {};
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[operation.details.networkId].networkRpcUrl);
      const cfa = new web3RpcInstance.eth.Contract(cfaABI, cfaAddress);
      const result = await cfa.methods.getFlow(operation.details.superToken.address, accountAddress, operation.details.to).call();
      return result;
    };

    const getFlowMap = async ({ operation, accountAddress, tokenAddress, transactionMap }) => {
      try {
        const result = await getFlow({ operation, accountAddress });
        const checkInCoinshift = transactionMap.get(`${accountAddress}-${operation.details.to}-${tokenAddress}`);
        let finalResponse = { exist: false };
        if (parseFloat(result?.deposit) > 0) {
          finalResponse = { exist: true, errorCode: STREAM_EXIST_IN_BLOCKCHAIN.code };
        } else if (!!checkInCoinshift) {
          finalResponse = { exist: true, errorCode: STREAM_EXIST_IN_COINSHIFT.code, transaction: checkInCoinshift };
        }
        return {
          sender: accountAddress,
          receiver: operation.details.to,
          tokenAddress,
          ...finalResponse,
        };
      } catch (error) {
        return {
          sender: accountAddress,
          receiver: operation.details.to,
          tokenAddress,
          exist: false,
          errorCode: UNABLE_TO_PROCESS.code,
        };
      }
    };

    const getAccountFlow = async ({ accountAddress, networkId, superTokenAddress }) => {
      const { cfaAddress } = STREAMING?.[networkId] ?? {};
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const cfa = new web3RpcInstance.eth.Contract(cfaABI, cfaAddress);
      const result = await cfa.methods.getAccountFlowInfo(superTokenAddress, accountAddress).call();
      return result;
    };

    const getActiveStreamUsersByAccountAddress = async (accountAddress, tokenAddress) => {
      const accountOrgDetails = await transactionRepository.findAccountIdOrgIdByAccountAddress(accountAddress, tokenAddress);
      if (!accountOrgDetails) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          `No active stream found for ${accountAddress} and token address ${(accountAddress, tokenAddress)}`
        );
      }
      const { accountId, organisationId } = accountOrgDetails;
      const users = await userAccountOrgUtilService.getUsersByOrgIdAccountId({ accountId, organisationId });
      return { users, organisationId };
    };

    return {
      createStreamPayout,
      updateStreamPayout,
      findStreamPayoutBy,
      findAllStreamPayoutBy,
      findStreamPayout,
      getFlow,
      getAccountFlow,
      getActiveStreamUsersByAccountAddress,
      getFlowMap,
    };
  }
);
