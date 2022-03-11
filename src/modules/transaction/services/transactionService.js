const { define } = require('src/containerHelper');

module.exports = define(
  'transactionService',
  ({
    accountService,
    transactionUserService,
    userOrganisationService,
    userAccountOrganisationService,
    transactionOperationService,
    transactionRepository,
    transactionDecorator: { transaction },
    gnosisService,
    CustomError,
    entityTaggingService,
    constants: { RUNTIME_ERROR, TRANSACTION, events },
    logger,
    transactionEntityActionLogService,
    eventService,
  }) => {
    const _formMetaData = ({ accountDetails, transactionBody, transactionType }) => {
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
          organisation: { id: organisationId },
        },
        body: {
          accountId,
          origin,
          transactionType,
          transactionBody,
          transactionBody: { to, tokenAddress, amount, ownerAddress: walletAddress },
        },
      } = data;
      let transactionId = '';
      const accountDetails = await accountService.findAccountByAccountId(accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist for given user');
      }
      const metadata = _formMetaData({ accountDetails, transactionBody, transactionType });
      const transactionPayload = {
        accountId,
        origin,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction: TRANSACTION.DIRECTION.OUTGOING,
        executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED,
        metadata,
      };

      const userOrg = await userOrganisationService.findUserOrgByUserIdOrgId(userId, organisationId);
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organization not exist for given user');
      }
      const userOrgAccount = await userAccountOrganisationService.findOrgAccountByUserOrgIdAccountId(userOrg?.id, accountId);
      if (!userOrgAccount) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist for given user');
      }
      const {
        account: { threshold, networkId },
      } = userOrgAccount;

      const callDataThreshold = threshold || threshold;
      const ownerAddress = to || walletAddress;
      logger.info(
        `Getting signature metadata for threshold ${callDataThreshold} having networkId ${networkId} with owners ${JSON.stringify(ownerAddress)}`
      );
      const operations = [{ type: transactionType, to, transferAmount: amount, token: { address: tokenAddress, decimals: 18 } }];
      const signinDataWIthMetaData = await gnosisService.encodeTransactionActionsSignatureData({
        operations,
        networkId,
        safeAddress: accountDetails.accountAddress,
      });
      await transaction(async () => {
        const transactionInstance = await transactionRepository.create({ ...transactionPayload });
        transactionId = transactionInstance?.id;
        await transactionOperationService.createTransactionOperation({ transactionId, type: transactionType, details: signinDataWIthMetaData });
      })();
      return { transactionId, web3WalletInteraction: signinDataWIthMetaData };
    };

    const captureUserAction = async ({ transactionId, body, loggedInUser }) => {
      const { action, signature, transactionHash } = body;
      let transactionDetails = await transactionRepository.findBy(['id', 'accountId', 'executionStatus'], { id: transactionId });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      const users = await userAccountOrganisationService.findAllUsersByAccountId(transactionDetails.accountId);
      const isSigner = users.some((user) => user.user.id === loggedInUser.id && user.isSigner);
      if (!isSigner) {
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
      const updateTransactionData = {};
      if (transactionDetails.executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        updateTransactionData.executionStatus = TRANSACTION.EXECUTION_STATUS.SUBMITTED;
      }
      // if confirmation step is execute, then capture transaction hash
      if ([TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].includes(action)) {
        updateTransactionData.transactionHash = transactionHash;
        // listen for blockchain events for confirmation
      }
      Object.keys(updateTransactionData).length && (await transactionRepository.update(updateTransactionData, transactionId));
    };

    const getTransactionDetails = async ({ transactionId }) => {
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const tags = await entityTaggingService.getResourceTagByEntityIds([transactionId]);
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

    const captureTransactionAction = async ({ entityId, data }) => {
      const { transactionHash } = data;
      const transactionAction = await transactionEntityActionLogService.findTransactionActionById(entityId);
      // TODO: validate callData with our callData
      if (!transactionAction) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Sorry, you cant play with our apis');
      }
      if (transactionAction.entityType === 'ACCOUNT') {
        await eventService.publishAppEvent(events.CAPTURE_ACCOUNT_TRANSACTION_HASH, { id: entityId, transactionHash });
      }
    };

    return { createTransaction, getTransactionDetails, captureUserAction, getTransactions, captureTransactionAction };
  }
);
