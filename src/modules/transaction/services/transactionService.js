const { define } = require('src/containerHelper');

module.exports = define(
  'transactionsService',
  ({
    accountService,
    transactionUserService,
    userOrganizationService,
    userAccountOrganizationService,
    TransactionOperationervice,
    transactionRepository,
    transactionDecorator: { transaction },
    gnosisService,
    CustomError,
    constants: { RUNTIME_ERROR },
    logger,
  }) => {
    const _formWeb3Data = ({ accountDetails, transactionBody, transactionType }) => {
      let web3Data = {};
      switch (transactionType) {
        case 'REMOVE_OWNER':
          web3Data = { ...transactionBody };
          break;
        case 'ADD_OWNER':
          web3Data = { ...transactionBody };
          break;
        case 'TRANSFER':
          web3Data = { from: accountDetails.accountAddress, ...transactionBody };
          break;
        default:
          break;
      }
      return web3Data;
    };

    const createTransaction = async (data) => {
      const {
        user: {
          id: userId,
          walletAddress,
          organization: { id: organizationId },
        },
        body: { accountId, origin, transactionType, transactionBody },
      } = data;
      let transactionId = '';
      const accountDetails = await accountService.findAccountByAccountId(accountId);
      const web3Data = _formWeb3Data({ accountDetails, transactionBody, transactionType });
      const transactionPayload = { accountId, origin, executionPlatform: 'GNOSIS', direction: 'OUTGOING', executionStatus: 'CREATED', web3Data };

      // signer pre-approved
      const userOrg = await userOrganizationService.findUserOrgByUserIdOrgId(userId, organizationId);
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organization not exist for given user');
      }
      const userOrgAccount = await userAccountOrganizationService.findOrgAccountByUserOrgIdAccountId(userOrg?.id, accountId);
      if (!userOrgAccount) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist for given user');
      }
      const {
        isSigner,
        account: { threshold, networkId },
      } = userOrgAccount;

      const callDataThreshold = transactionBody?.threshold || threshold;
      const ownerAddress = transactionBody?.to || transactionBody?.ownerAddresses;
      logger.info(`Getting calldata for threshold ${threshold} having networkId ${networkId} with owners ${JSON.stringify(ownerAddress)}`);
      const callData = await gnosisService.createSafeCallData({
        threshold: `${callDataThreshold}`,
        networkId: `${networkId}`,
        ownerAddresses: [ownerAddress],
      });

      await transaction(async () => {
        const transactionInstance = await transactionRepository.create({ ...transactionPayload, web3Data: callData });
        transactionId = transactionInstance?.id;
        if (isSigner) {
          await transactionUserService.createTransactionUser({ transactionId, userId, signingAddress: walletAddress, action: 'APPROVE' });
        }
        await TransactionOperationervice.createTransactionOperation({ transactionId, type: transactionType });
      })();
    };

    const captureTransactionHash = async (data) => {
      const accountDetails = await accountService.findAccountByAccountId(data.accountId);
      if (accountDetails) {
        await transactionRepository.update({ transactionHash: data.transactionHash }, { id: data.transactionId });
      }
    };

    const getTransactionDetails = async ({ transactionId }) => {
      const results = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      return results;
    };

    return { createTransaction, captureTransactionHash, getTransactionDetails };
  }
);
