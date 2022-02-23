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
    resourceTaggingUtilService,
    constants: { RUNTIME_ERROR, TRANSACTION },
    logger,
  }) => {
    const _formWeb3Data = ({ accountDetails, transactionBody, transactionType }) => {
      const web3DataObj = {
        [TRANSACTION.OPERATIONS.REMOVE_OWNER]: { ...transactionBody },
        [TRANSACTION.OPERATIONS.ADD_OWNER]: { ...transactionBody },
        [TRANSACTION.OPERATIONS.TRANSFER]: { from: accountDetails.accountAddress, ...transactionBody },
      };
      return web3DataObj[transactionType] || { ...transactionBody };
    };

    const createTransaction = async (data) => {
      const {
        user: {
          id: userId,
          organization: { id: organizationId },
        },
        body: { accountId, origin, transactionType, transactionBody },
      } = data;
      let transactionId = '';
      const accountDetails = await accountService.findAccountByAccountId(accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist for given user');
      }
      const web3Data = _formWeb3Data({ accountDetails, transactionBody, transactionType });
      const transactionPayload = {
        accountId,
        origin,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction: TRANSACTION.DIRECTION.OUTGOING,
        executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED,
        web3Data,
      };

      const userOrg = await userOrganizationService.findUserOrgByUserIdOrgId(userId, organizationId);
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organization not exist for given user');
      }
      const userOrgAccount = await userAccountOrganizationService.findOrgAccountByUserOrgIdAccountId(userOrg?.id, accountId);
      if (!userOrgAccount) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist for given user');
      }
      const {
        account: { threshold, networkId },
      } = userOrgAccount;

      const callDataThreshold = transactionBody?.threshold || threshold;
      const ownerAddress = transactionBody?.to || transactionBody?.ownerAddress;
      logger.info(`Getting calldata for threshold ${callDataThreshold} having networkId ${networkId} with owners ${JSON.stringify(ownerAddress)}`);
      const callData = await gnosisService.createSafeCallData({
        threshold: `${callDataThreshold}`,
        networkId: `${networkId}`,
        ownerAddresses: [ownerAddress],
      });

      await transaction(async () => {
        const transactionInstance = await transactionRepository.create({ ...transactionPayload, web3Data: callData });
        transactionId = transactionInstance?.id;
        await TransactionOperationervice.createTransactionOperation({ transactionId, type: transactionType });
      })();
    };

    const captureTransactionHash = async (data) => {
      const accountDetails = await accountService.findAccountByAccountId(data.accountId);
      if (accountDetails) {
        await transactionRepository.update({ transactionHash: data.transactionHash }, { id: data.transactionId });
      }
      // listen to blockchain completion capture transactionReceipt and explore. 0x0 is rejection
    };

    const captureUserAction = async ({ transactionId, body, loggedInUser }) => {
      const { action, signature } = body;
      const transactionDetails = await transactionRepository.findBy(['id', 'accountId'], { id: transactionId });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      // get all users of that account details
      // check whether user who is taking action is eligible to perform action
      const users = await userAccountOrganizationService.findAllUsersByAccountId(transactionDetails.accountId);
      let isSigner = false;
      for (const user of users) {
        if (user.user.id === loggedInUser.id && user.isSigner) {
          isSigner = true;
        }
      }
      if (isSigner) {
        logger.info(`You are not signer or not part of the account`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer or not part of the account');
      }
      await transactionUserService.createTransactionUser({
        transactionId,
        userId: loggedInUser.id,
        signingAddress: loggedInUser.walletAddress,
        action,
        signature,
      });
      // TODO mark the transaction as failed in blockchain also
    };

    const getTransactionDetails = async ({ transactionId }) => {
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const tags = await resourceTaggingUtilService.getResourceTagByEntityIds([transactionId]);
      tags && tags.length && (transactionInfo.tags = tags);
      return transactionInfo;
    };

    const getTransactions = async ({ accountId }) => {
      const transactionInfoList = await transactionRepository.findTransactionsByAccountId(accountId);
      if (!transactionInfoList) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${accountId}`);
      }
      return transactionInfoList;
    };

    return { createTransaction, captureTransactionHash, getTransactionDetails, captureUserAction, getTransactions };
  }
);
