const { define } = require('src/containerHelper');
const xss = require('xss');
const { parse } = require('json2csv');
const { Web3Adapter } = require('contract-proxy-kit');
const { omit, uniq } = require('ramda');
const { Op } = require('sequelize');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'transactionService',
  ({
    accountService,
    bigNumber,
    cache,
    cls,
    config,
    constants: {
      NOTIFICATION_LIST,
      RUNTIME_ERROR,
      cacheKeys,
      TRANSACTION,
      CACHE_EXPIRY,
      sequelizeSearch,
      events,
      TAG_TYPES,
      ZERO_ADDRESS,
      notifications,
      ACCOUNT,
      ORGANISATION_STATUS,
    },
    contactService,
    CustomError,
    entityTaggingService,
    eventService,
    gnosisApiTransactionsService,
    gnosisService,
    httpClient,
    logger,
    nativeTokenUtilService,
    networkTokenService,
    organisationAccountService,
    sequelize: { sequelize },
    streamPayoutService,
    superTokenService,
    tokenPricesService,
    transactionDecorator: { transaction },
    transactionNotesService,
    transactionOperationService,
    transactionRepository,
    transactionSyncService,
    transactionUserService,
    transactionUtilService,
    userAccountOrgUtilService,
    userService,
    utils,
    web3,
    gnosisAssets,
    evmDataDecodingService,
    evmOperationEncodingService,
    userOrganisationRepository,
    date: moment,
  }) => {
    const OWNER_OPERATIONS = new Set([
      TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
      TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
      TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
    ]);

    const isTransactionExecutable = async ({ transactionId }) => {
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);

      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }

      transactionInfo = transactionInfo.get({ plain: true });

      if (
        [
          TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          TRANSACTION.EXECUTION_STATUS.SUBMITTED,
          TRANSACTION.EXECUTION_STATUS.PROPOSAL,
          TRANSACTION.EXECUTION_STATUS.DISCARD,
          TRANSACTION.EXECUTION_STATUS.FAILED,
          TRANSACTION.EXECUTION_STATUS.REJECTED,
        ].includes(transactionInfo.executionStatus)
      ) {
        return { isExecutable: true, doPastTransactionExist: false };
      }

      const {
        account: { accountAddress, networkId },
        metadata,
        organisationId,
      } = transactionInfo;

      const coinshiftNonce = metadata?.input?.APPROVE?.nonce ?? 0;

      const blockChainNonce = await gnosisService.getTransactionNonce({
        safeAddress: accountAddress,
        networkId,
        organisationId,
      });

      const isExecutable = coinshiftNonce >= blockChainNonce;

      const doPastTransactionExist = coinshiftNonce - blockChainNonce > 0;

      if (!isExecutable) {
        logger.info(`blockChainNonce :: ${blockChainNonce} and coinshiftNonce :: ${coinshiftNonce} for transactionId :: ${transactionId}`);

        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const gnosisContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, accountAddress);

        const currentBlockNumber = await web3RpcInstance.eth.getBlockNumber();

        let executionStatus = TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE;

        const blockOfNonce = await gnosisService.getBlockOfNonce({
          gnosisContract,
          nonce: coinshiftNonce,
          minBlock: currentBlockNumber - 450,
          maxBlock: currentBlockNumber,
        });

        if (blockOfNonce.success) {
          const block = await web3RpcInstance.eth.getBlock(blockOfNonce.blockNumber, true);

          if (block) {
            let blockchainTransactions = block.transactions.filter(({ to }) => to?.toLowerCase() === accountAddress.toLowerCase());

            abiDecoder.addABI(gnosisAssets.latest.gnosisSafe.abi);

            blockchainTransactions = blockchainTransactions
              .map((e1) => {
                e1.decodedData = abiDecoder.decodeMethod(e1.input);
                return e1;
              })
              .filter((e2) => e2.decodedData.name === 'execTransaction');

            executionStatus = await transactionUtilService.getTransactionExecutionStatusFromChain({
              gnosisContract,
              blockchainTransactions,
              transactionInfo,
              coinshiftNonce,
            });
          }
        }

        executionStatus && (await transactionRepository.update({ executionStatus, executedAt: new Date() }, transactionId));
      }

      return { isExecutable, doPastTransactionExist };
    };

    const _manageOwnersValidation = ({ owners, transactionType, operations }) => {
      switch (transactionType) {
        case TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER: {
          // put it at joi level, later
          for (const operation of operations) {
            operation.owner = web3.toCheckSum(operation.owner);
          }
          const removedOwner = operations.map((operation) => operation.owner);
          const existence = owners.some((owner) => removedOwner.includes(owner));
          return { ownerValidation: !existence, message: 'EOA address must be part of safe' };
        }
        case TRANSACTION.TRANSACTION_TYPES.ADD_OWNER: {
          // put it at joi level, later
          for (const operation of operations) {
            operation.owner = web3.toCheckSum(operation.owner);
          }
          const addedOwners = operations.map((operation) => operation.owner);
          const existence = owners.some((owner) => addedOwners.includes(owner));
          return { ownerValidation: existence, message: 'This EOA address is already part of safe' };
        }
        case TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER: {
          // put it at joi level, later
          for (const operation of operations) {
            operation.oldOwner = web3.toCheckSum(operation.oldOwner);
            operation.newOwner = web3.toCheckSum(operation.newOwner);
          }
          const replaceOwners = operations.map((operation) => operation.newOwner);
          const existence = owners.some((owner) => replaceOwners.includes(owner));
          return { ownerValidation: existence, message: 'This EOA address is already part of safe' };
        }
        default:
          throw new Error('Implementation not found');
      }
    };

    const createTransaction = async (data) => {
      const {
        body: { accountId, origin, operations: operationsInput, notes = '', transactionType, isProposal, tagIds },
        user: {
          id: loggedInUserId,
          organisation: { id: organisationId },
        },
        feMetaData,
      } = data;
      let executionStatus = TRANSACTION.EXECUTION_STATUS.CREATED;

      if (isProposal) {
        executionStatus = TRANSACTION.EXECUTION_STATUS.PROPOSAL;
      }

      const accountDetails = await accountService.findAccountByAccountId(accountId);

      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist');
      }

      if (transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT) {
        await streamPayoutService.streamPayoutValidation({ operations: operationsInput, account: accountDetails });
      }

      const { networkId, accountAddress } = accountDetails;

      const user = await userService.findUserByUserId(loggedInUserId);

      const safeOwnersResult = await gnosisService.getSafeOwners({
        requests: [
          {
            safeAddress: accountAddress,
            networkId,
          },
        ],
      });

      const { owners } = safeOwnersResult[accountAddress][networkId];

      const isSigner = owners.includes(user.walletAddress);

      if (OWNER_OPERATIONS.has(transactionType)) {
        const { ownerValidation, message } = _manageOwnersValidation({
          owners,
          transactionType,
          operations: operationsInput,
        });

        if (ownerValidation) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, message);
        }
      }

      if (!isSigner && executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to create transaction`);
      }
      // validations end, create new function to handle all validation
      const operations = await transactionUtilService.decorateOperations({ networkId, operations: operationsInput });

      logger.info(`Getting signature metadata for account: ${accountId} in networkId ${networkId}`);
      let [signingData, nonce] = ['', undefined];
      let metadata = {};
      const transactionPayload = {
        accountId,
        organisationId,
        origin,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction: TRANSACTION.DIRECTION.OUTGOING,
        executionStatus,
        metadata,
        signingData,
        feMetaData,
        transactionType,
      };

      if (executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        const encodeTransactionActionsSignatureDataResponse = await gnosisService.encodeTransactionActionsSignatureData({
          operations,
          networkId,
          safeAddress: accountDetails.accountAddress,
          accountId,
          organisationId,
          transactionType,
        });
        transactionPayload.metadata = encodeTransactionActionsSignatureDataResponse?.metadata;
        metadata = encodeTransactionActionsSignatureDataResponse?.metadata;
        nonce = metadata?.input?.APPROVE?.nonce;
        transactionPayload.signingData = encodeTransactionActionsSignatureDataResponse?.signingData;
        signingData = transactionPayload.signingData;
      } else {
        // delete transactionPayload.metadata;
        delete transactionPayload.signingData;
      }
      let autoApprovedSignature;
      if (owners.length === 1 && !isProposal) {
        const owner = owners[0];
        // (r, s, v) where v is 1 means this signature is approved by the address encoded in value r
        // For a single user, we auto generate the signature without prompting the user
        autoApprovedSignature = web3.web3.eth.abi.encodeParameters(['address', 'uint256', 'uint8'], [owner, 0, 1]);
        const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
          operations,
          networkId,
          safeAddress: accountAddress,
          transaction: { metadata },
          transactionUserActions: [{ signingAddress: owner, signature: autoApprovedSignature }],
          owner,
        });
        signingData = execTransactionSigningData;
      }
      if (executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED) {
        transactionPayload.createdBy = loggedInUserId;
        transactionPayload.createdAt = Date.now();
      }
      if (executionStatus === TRANSACTION.EXECUTION_STATUS.PROPOSAL) {
        transactionPayload.proposedBy = loggedInUserId;
        transactionPayload.proposedAt = Date.now();
      }
      let totalFiatBalance = 0;

      const decodeTxData = async () => {
        const {
          to,
          value,
          data: approveData,
        } = await evmOperationEncodingService.encode({ operations, networkId, safeAddress: accountAddress, transactionType });

        const decodeRequest = {
          to,
          value,
          data: approveData,
          networkId,
          from: null,
        };
        return evmDataDecodingService.decode(decodeRequest);
      };

      metadata.decodedInput = await decodeTxData();
      for (const operation of operations) {
        if (
          [
            TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
          ].includes(operation.type)
        ) {
          const tokenAddress = operation.token.address;
          const superTokenInfo = await superTokenService.getSuperTokenByUnderlyingAddressAndNetworkId({
            networkId,
            tokenAddress,
          });
          operation.superToken = {
            symbol: superTokenInfo.symbol,
            address: superTokenInfo.address,
            decimal: superTokenInfo.decimal,
          };
        }
        if (
          [
            TRANSACTION.OPERATIONS.ERC20_OUTGOING,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
          ].includes(operation.type)
        ) {
          // store icon, symbol
          let tokenInfo;
          if (operation?.token?.address === ZERO_ADDRESS) {
            tokenInfo = nativeTokenUtilService.getNativeTokenInfo(operation.networkId);
          } else {
            tokenInfo = await networkTokenService.setOrGetCacheByNetworkIdTokenAddress(operation.networkId, operation.token.address);
          }
          if (operation.superToken) {
            operation.superToken.logoUrl = tokenInfo.logoUrl;
          }
          operation.token.symbol = tokenInfo.symbol;
          operation.token.logoUrl = tokenInfo.logoUrl;
          operation.token.decimal = tokenInfo.decimal;
          operation.token.networkId = networkId;
          // store token amount and fiatBalance
          const fiatConversionRate = await tokenPricesService.getPricesByNetworkIdTokenAddress({
            networkId,
            tokenAddress: operation?.token?.address,
          });
          if (TRANSACTION.OPERATIONS.ERC20_OUTGOING === operation.type) {
            const fiatBalance = bigNumber.wrap(fiatConversionRate * operation.amount).toFixed(5);
            operation.fiatConversion = fiatConversionRate;
            operation.fiatBalance = fiatBalance;
            totalFiatBalance = bigNumber.add(totalFiatBalance, fiatBalance).toFixed(5);
          }
        }
      }

      // Note : Nex section works only in case of 1 operation (Specifically WalletConnect flow).
      if (operations.length === 1) {
        transactionPayload.metadata.appMeta = operations[0].metaInfo?.appMeta;
      }
      let transactionId = '';
      await transaction(async () => {
        const transactionInstance = await transactionRepository.create({ ...transactionPayload });
        transactionId = transactionInstance?.id;
        if (transactionId && tagIds && tagIds.length) {
          await entityTaggingService.addResourceTaggingByIds(transactionId, TAG_TYPES.TRANSACTION, tagIds, organisationId);
        }
        await transactionOperationService.createTransactionOperations({ transactionId, operations });
        if (notes) {
          await transactionNotesService.createOrUpdate({ notes: xss(notes), transactionId, organisationId });
        }
        executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED &&
          (await accountService.captureNonce({
            accountId,
            nonce,
          }));
      })();

      // notification
      const eventName = transactionUtilService.getCreateNotificationEventName({ transactionType, isProposal });
      const message = await transactionUtilService.getNotificationMessage({
        executionStatus,
        userId: loggedInUserId,
        transactionType,
        action: NOTIFICATION_LIST.APPROVE,
        transactionDetails: { metadata: transactionPayload.metadata },
      });

      if (!!eventName) {
        await eventService.publishAppEvent(eventName, {
          account: accountDetails,
          user: { id: loggedInUserId },
          organisation: { id: organisationId },
          transaction: { fiatBalance: bigNumber.wrap(totalFiatBalance).toFixed(5), id: transactionId, transactionType },
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          message,
        });
        await eventService.publishAppEvent(eventName, {
          payload: { accountId, origin, notes, transactionType, isProposal, tagIds },
          account: accountDetails,
          user: { id: loggedInUserId },
          organisation: { id: organisationId },
          transaction: { fiatBalance: bigNumber.wrap(totalFiatBalance).toFixed(5), id: transactionId },
          notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          message,
        });
      } else if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
          TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
        ].includes(transactionType)
      ) {
        await eventService.publishAppEvent(transactionType, {
          account: accountDetails,
          user: { id: loggedInUserId },
          organisation: { id: organisationId },
          transaction: { fiatBalance: bigNumber.wrap(totalFiatBalance).toFixed(5), id: transactionId },
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          message,
        });
        await eventService.publishAppEvent(transactionType, {
          payload: { accountId, origin, notes, transactionType, isProposal, tagIds },
          account: accountDetails,
          user: { id: loggedInUserId },
          organisation: { id: organisationId },
          transaction: { fiatBalance: bigNumber.wrap(totalFiatBalance).toFixed(5), id: transactionId },
          notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          message,
        });
      }

      return { accountId, transactionId, signingData };
    };

    const submitTransactionToGnosisApi = async ({ data: eventData }) => {
      const { networkId, transactionDetails, safeAddress, transactionHash, sender, transactionId, action } = eventData;
      try {
        const userActions = await transactionUserService.getUserActionsForTransactionId(transactionId);

        {
          const {
            metadata: {
              input: {
                [TRANSACTION.USER_ACTION_STATUS.APPROVE]: {
                  to,
                  value,
                  data,
                  operation,
                  gasToken,
                  safeTxGas,
                  baseGas,
                  gasPrice,
                  refundReceiver,
                  nonce,
                  contractTransactionHash,
                },
              },
            },
          } = transactionDetails;

          const transactionSignatures = userActions
            .filter(({ action: userAction }) => userAction === TRANSACTION.USER_ACTION_STATUS.APPROVE)
            .sort((a, b) => (a.signingAddress.toLowerCase() > b.signingAddress.toLowerCase() ? 1 : -1))
            .map(({ signature }) => signature.replace('0x', ''))
            .join('');

          if (transactionSignatures.length) {
            const transactionPayload = {
              to,
              value,
              data,
              operation,
              gasToken,
              safeTxGas,
              baseGas,
              gasPrice,
              refundReceiver,
              nonce,
              contractTransactionHash,
              sender,
              signature: `0x${transactionSignatures}`,
            };

            if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE) {
              transaction.transactionHash = transactionHash;
              transaction.isExecuted = true;
            }

            await gnosisApiTransactionsService.submitTransaction({
              networkId,
              safeAddress,
              transactionData: transactionPayload,
            });
          }
        }

        {
          const {
            metadata: {
              input: {
                [TRANSACTION.USER_ACTION_STATUS.REJECT]: {
                  to,
                  value,
                  data,
                  operation,
                  gasToken,
                  safeTxGas,
                  baseGas,
                  gasPrice,
                  refundReceiver,
                  nonce,
                  contractTransactionHash,
                },
              },
            },
          } = transactionDetails;

          const transactionSignatures = userActions
            .filter(({ action: userAction }) => userAction === TRANSACTION.USER_ACTION_STATUS.REJECT)
            .sort((a, b) => (a.signingAddress.toLowerCase() > b.signingAddress.toLowerCase() ? 1 : -1))
            .map(({ signature }) => signature.replace('0x', ''))
            .join('');

          if (transactionSignatures.length) {
            const transactionPayload = {
              to,
              value,
              data,
              operation,
              gasToken,
              safeTxGas,
              baseGas,
              gasPrice,
              refundReceiver,
              nonce,
              contractTransactionHash,
              sender,
              signature: `0x${transactionSignatures}`,
            };

            if (action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
              transaction.transactionHash = transactionHash;
              transaction.isExecuted = true;
            }

            await gnosisApiTransactionsService.submitTransaction({
              networkId,
              safeAddress,
              transactionData: transactionPayload,
            });
          }
        }
      } catch (error) {
        logger.error(error);
      }
    };

    const captureUserAction = async ({ transactionId, body, loggedInUser }) => {
      const { action, transactionHash } = body;
      let { signature } = body;
      const { signingType } = body;
      const originalSignature = signature;
      let startBlockNumber;
      const {
        id: loggedInUserId,
        walletAddress,
        organisation: { id: organisationId },
      } = loggedInUser;
      // validations
      let transactionDetails = await transactionRepository.findBy(
        [
          'id',
          'organisationId',
          'accountId',
          'executionStatus',
          'signingData',
          'metadata',
          'initiatedAt',
          'initiatedBy',
          'executedAt',
          'executedBy',
          'createdAt',
          'transactionType',
          'origin',
        ],
        {
          id: transactionId,
        }
      );
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      // if (transactionDetails.organisationId !== organisationId && transactionDetails.origin !== TRANSACTION.ORIGIN.GNOSIS_API) {
      //   throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `You have no rights to do any confirmation`);
      // }
      if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE || action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
        const executedUserAction = await transactionUserService.getExecutedActionByTransactionIdAction(transactionDetails.id, action);
        if (executedUserAction.length > 0) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction Execution has already been started`);
        }
      }

      transactionDetails = transactionDetails.get({ plain: true });

      if (transactionDetails.executionStatus === TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          `Transaction has been marked as ${TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE}`
        );
      }
      // user should be signer
      let userAccountOrg = await userAccountOrgUtilService.getUserAccountOrgByUserIdAccountIdOrgId(
        loggedInUserId,
        transactionDetails.accountId,
        organisationId
      );
      if (!userAccountOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You have no rights to do any confirmation');
      }
      userAccountOrg = userAccountOrg.get({ plain: true });

      const isSigner = await gnosisService.isSigner(
        userAccountOrg.account.accountAddress,
        userAccountOrg.account.networkId,
        userAccountOrg.user_organisation.user.walletAddress
      );
      if (!isSigner) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You have no rights to do any confirmation');
      }
      // account existence
      const accountDetails = await accountService.findAccountByAccountId(transactionDetails.accountId);
      if (!accountDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Account not exist');
      }
      const { accountAddress, networkId } = accountDetails;
      // fetch owners from blockchain
      const safeOwnersResult = await gnosisService.getSafeOwners({
        requests: [
          {
            safeAddress: accountAddress,
            networkId,
          },
        ],
      });
      const { owners, threshold } = safeOwnersResult[accountAddress][networkId];

      const transactionObject = {};
      if (
        !transactionDetails.initiatedBy &&
        !transactionDetails.initiatedAt &&
        [TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(action)
      ) {
        transactionObject.initiatedBy = loggedInUserId;
        transactionObject.initiatedAt = Date.now();
      }

      if (
        !transactionDetails.executedBy &&
        !transactionDetails.executedAt &&
        [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].includes(action)
      ) {
        const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[accountDetails.networkId].networkRpcUrl);
        startBlockNumber = (await web3RpcInstance.eth.getBlockNumber()) - 10; // for safety, please decrease block number if not mined
        transactionObject.submittedAt = Date.now();
        transactionObject.metadata = transactionDetails.metadata;
        transactionObject.metadata.startBlockNumber = startBlockNumber;
        transactionObject.transactionHash = transactionHash;
      }
      // signature verification
      const { signingData } = transactionDetails;
      if ([TRANSACTION.USER_ACTION_STATUS.APPROVE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(action)) {
        signature = await transactionUtilService.transactionSignatureVerification({
          signature,
          originalSignature,
          signingData,
          walletAddress,
          action,
          signingType,
        });
        if (transactionDetails.executionStatus === TRANSACTION.EXECUTION_STATUS.PROPOSAL) {
          transactionObject.createdBy = loggedInUserId;
          transactionObject.createdAt = Date.now();
          transactionObject.executionStatus = TRANSACTION.EXECUTION_STATUS.CREATED;
        }
      }

      const currentOwner = owners.filter((owner) => owner === walletAddress);
      if (currentOwner.length === 0) {
        logger.info(`You are not signer or not part of the account`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You are not signer or not part of the account');
      }
      const currentUserAction = await transactionUserService.getUserActionByUserIdTransactionIdAction(loggedInUserId, transactionDetails.id, action);
      if (!currentUserAction) {
        // store transaction user action
        const transactionUserAction = {
          transactionId: transactionDetails.id,
          userId: loggedInUserId,
          signingAddress: walletAddress,
          action,
          signature,
        };
        await transactionUserService.createTransactionUser(transactionUserAction);
      } else {
        await transactionUserService.updateTransactionUser({ action, signature }, loggedInUserId, transactionId, action);
      }
      if (action === TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE || action === TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE) {
        // capture transaction hash in log table
        await transaction(async () => {
          await transactionRepository.update(
            {
              ...transactionObject,
              executionStatus: TRANSACTION.EXECUTION_STATUS.SUBMITTED,
            },
            transactionId
          );
        })();
        // capture transaction hash and mark status as complete
        await eventService.publishAppEvent(events.CAPTURE_TRANSACTION_HASH, {
          transactionId,
          transactionHash,
          networkId,
          walletAddress,
          startBlockNumber,
          loggedInUser,
          action,
          owners,
          threshold,
        });
      } else if (Object.keys(transactionObject).length) {
        await transactionRepository.update(transactionObject, transactionId);
      }
      if (
        [
          TRANSACTION.TRANSACTION_TYPES.ADD_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REMOVE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.REPLACE_OWNER,
          TRANSACTION.TRANSACTION_TYPES.CHANGE_THRESHOLD,
          TRANSACTION.TRANSACTION_TYPES.MASS_PAYOUT,
          TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
          TRANSACTION.TRANSACTION_TYPES.WALLET_CONNECT,
        ].includes(transactionDetails.transactionType)
      ) {
        const eventName = action;
        const { accountId, executionStatus, transactionType } = transactionDetails;
        const message = await transactionUtilService.getNotificationMessage({
          executionStatus,
          userId: loggedInUserId,
          transactionType,
          action,
          transactionDetails,
        });
        // notification transaction approval or reject
        await eventService.publishAppEvent(eventName, {
          account: {
            id: accountId,
            networkId,
            name: accountDetails.name,
            accountAddress: accountDetails.accountAddress,
          },
          user: loggedInUser,
          organisation: { id: organisationId },
          transaction: { id: transactionId, transactionType },
          notificationType: notifications.NOTIFICATION_TYPES.PUSH,
          message,
        });
        await eventService.publishAppEvent(eventName, {
          payload: { action, transactionHash },
          account: {
            id: accountId,
            networkId,
            name: accountDetails.name,
            accountAddress: accountDetails.accountAddress,
          },
          user: loggedInUser,
          organisation: { id: organisationId },
          transaction: { id: transactionId, transactionType },
          notificationType: notifications.NOTIFICATION_TYPES.SLACK,
          message,
        });
      }

      // submitting transaction to gnosis API
      delete transactionDetails.feMetaData;
      await eventService.publishAppEvent([events.GNOSIS_MIGRATION.SUBMIT_GNOSIS], {
        transactionDetails,
        safeAddress: accountAddress,
        transactionHash,
        sender: walletAddress,
        transactionId,
        action,
        networkId,
      });
    };

    const _generateSigninData = async (data) => {
      const { action, userActions, currentOwnerSigningAddress, networkId, accountAddress, metadata, signingData, confirmationStep, operations } =
        data;
      let isSignatureAlreadyTaken = false;
      const sanitizedUserActions = [];
      const userActionMap = new Map();
      for (const userAction of userActions) {
        if (currentOwnerSigningAddress === userAction.user.walletAddress && userAction.action === action && userAction.signature !== null) {
          isSignatureAlreadyTaken = true;
        }
        if (!!userAction.signature && userAction.action === action) {
          if (!userActionMap.has(`${userAction.user.walletAddress}`)) {
            sanitizedUserActions.push({ signingAddress: userAction.user.walletAddress, signature: userAction.signature });
          } else {
            userActionMap.set(`${userAction.user.walletAddress}`, true);
          }
        }
      }
      if (!isSignatureAlreadyTaken) {
        logger.info(`currentOwnerSigningAddress :: ${currentOwnerSigningAddress}`);
        // verify this logic with Sri
        const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const ethLibAdapter = new Web3Adapter({ web3: web3Instance });
        const autoApprovedSignature = ethLibAdapter.abiEncodePacked(
          { type: 'uint256', value: currentOwnerSigningAddress }, // r
          { type: 'uint256', value: 0 }, // s
          { type: 'uint8', value: 1 } // v
        );
        logger.info(`AutoApprovedSignature for ${currentOwnerSigningAddress} is ${autoApprovedSignature}`);
        sanitizedUserActions.push({ signingAddress: currentOwnerSigningAddress, signature: autoApprovedSignature });
      }
      logger.info(`Signatures given to generate signindata to execute are :: ${JSON.stringify(sanitizedUserActions)} for action ${action}`);
      const { signingData: execTransactionSigningData } = await gnosisService.encodeExecTransactionCallData({
        operations,
        networkId,
        safeAddress: accountAddress,
        transaction: { metadata },
        transactionUserActions: sanitizedUserActions,
        owner: currentOwnerSigningAddress,
      });
      for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(execTransactionSigningData)) {
        for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
          if (actionName === confirmationStep) {
            signingData[singinStrategy][actionName] = confirmationObj;
          }
        }
      }
      return signingData;
    };

    const getTransactionDetails = async ({ transactionId, user }) => {
      await transactionSyncService.syncTransaction({ transactionId, user });

      const {
        walletAddress,
        id: loggedInUserId,
        organisation: { id: organisationId },
      } = user;
      let transactionInfo = await transactionRepository.findTransactionInfoByTransactionId(transactionId);
      if (!transactionInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionInfo = transactionInfo.get({ plain: true });
      const {
        metadata,
        accountId,
        transaction_operations: operations,
        account: { networkId, accountAddress },
      } = transactionInfo;

      if (transactionInfo.transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT) {
        transactionInfo.streamType = operations[0].type;
      }
      // const safeOwnersResult = await gnosisService.getSafeOwners({ requests: [{ safeAddress: accountAddress, networkId }] });
      // const { owners, threshold } = safeOwnersResult[accountAddress][networkId];

      let { signingData } = transactionInfo;
      transactionInfo = omit(['signingData'], transactionInfo);
      const transactionFiatBalanceMap = new Map();
      const tags = await entityTaggingService.getResourceTagByEntityIdsOrganisationId({
        ids: [transactionId],
        organisationId,
      });
      transactionInfo.tags = tags.size > 0 ? Array.from(...tags.values()) : [];
      transactionInfo.totalFiatBalance = transactionFiatBalanceMap.get(transactionInfo.id);
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId,
        organisationId,
        isActive: true,
      });
      transactionInfo.account.accountName = organisationAccount?.accountName ?? ACCOUNT.NAME;
      if (transactionInfo?.metadata?.input?.APPROVE) {
        transactionInfo.nonce = transactionInfo?.metadata?.input?.APPROVE.nonce;
      }
      if (transactionInfo.organisationId !== organisationId) {
        delete transactionInfo.signingData;
      }
      const transactionNote = await transactionNotesService.getTransactionByTransactionIdOrgId({
        transactionId,
        organisationId,
      });
      if (transactionNote) {
        transactionInfo.notes = transactionNote?.[0]?.notes;
      }

      const safeOwnersResult = await gnosisService.getSafeOwners({
        requests: [
          {
            safeAddress: accountAddress,
            networkId,
          },
        ],
      });
      const { owners, threshold } = safeOwnersResult[accountAddress][networkId];
      transactionInfo?.account && (transactionInfo.account.watchedSafe = !owners.includes(walletAddress));
      if (TRANSACTION.EXECUTION_STATUS.SUBMITTED === transactionInfo.executionStatus) {
        await cache.set(
          cacheKeys.transactionTimeline(accountAddress, networkId),
          JSON.stringify({
            owners,
            threshold,
          }),
          CACHE_EXPIRY.TIMELINE
        );
      }

      transactionInfo = await transactionUtilService.getTransactionSnaphotOrRealTimeData({
        transactionInfo,
        networkId,
        accountAddress,
        loggedInUserId,
        walletAddress,
        organisationId,
      });
      const userActions = transactionInfo.transaction_user_actions;
      let totalFiatBalance = 0;
      for (const operation of operations) {
        totalFiatBalance = bigNumber.add(totalFiatBalance, operation.details.fiatBalance ?? 0).toFixed(5);
        const operationMetadata = operation.transaction_operation_metadata.filter((item) => item.organisationId === organisationId);
        if (operationMetadata.length > 0) {
          operation.transaction_operation_metadata = operationMetadata;
        } else if (!operation.transaction_operation_metadata) {
          operation.metaInfo = operation.transaction_operation_metadata?.[0]?.metadata;
          operation.details.metaInfo = operation.transaction_operation_metadata?.[0]?.metadata;
        }
        if (operation.transaction_operation_metadata?.[0]?.metadata) {
          const operationMetadataOrganisationId = operation.transaction_operation_metadata?.[0]?.organisationId;
          operation.metaInfo = operation.transaction_operation_metadata?.[0]?.metadata;
          operation.details.metaInfo = operation.transaction_operation_metadata?.[0]?.metadata;
          if (operationMetadataOrganisationId !== organisationId) {
            if (operation.details && operation.details.metaInfo) {
              operation.details.metaInfo.name = '';
              operation.details.metaInfo.ens = '';
              operation.details.metaInfo.tags = [];
            }

            if (operation.metaInfo) {
              operation.metaInfo.name = '';
              operation.metaInfo.ens = '';
              operation.metaInfo.tags = [];
            }
          }
        } else {
          delete operation.transaction_operation_metadata;
          if (transactionInfo.organisationId !== organisationId) {
            delete operation.details.name;
            if (operation.details && operation.details.metaInfo) {
              operation.details.metaInfo.name = '';
              operation.details.metaInfo.ens = '';
              operation.details.metaInfo.tags = [];
            }

            if (operation.metaInfo) {
              operation.metaInfo.name = '';
              operation.metaInfo.ens = '';
              operation.metaInfo.tags = [];
            }
          }
        }
      }
      transactionInfo.totalFiatBalance = totalFiatBalance;

      // fetch contact names from contact
      if (
        [
          TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
          TRANSACTION.EXECUTION_STATUS.SUBMITTED,
          TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
          TRANSACTION.EXECUTION_STATUS.DISCARD,
          TRANSACTION.EXECUTION_STATUS.REJECTED,
        ].includes(transactionInfo.executionStatus)
      ) {
        if (transactionInfo.organisationId !== organisationId) {
          delete transactionInfo.feMetaData;
        }
        return { transactionInfo };
      }
      // add current user wallet address to eip712 structured data
      if (signingData) {
        for (const [singinStrategy, execTransactionSigningDataItem] of Object.entries(signingData)) {
          if (singinStrategy === 'eip712SigningStrategy') {
            for (const [actionName, confirmationObj] of Object.entries(execTransactionSigningDataItem)) {
              signingData[singinStrategy][actionName] = [walletAddress, confirmationObj];
            }
          }
        }
      }

      const currentOwner = owners.filter((owner) => owner === walletAddress);
      const currentOwnerSigningAddress = currentOwner[0];
      const [otherApproveAction, otherRejectAction] = [[], []];
      for (const userAction of userActions) {
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.REJECT && userAction.user.walletAddress !== walletAddress) {
          otherRejectAction.push(userAction);
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.REJECT && userAction.user.walletAddress === walletAddress) {
          delete signingData.defaultSigningStrategy.REJECT;
          delete signingData.eip712SigningStrategy.REJECT;
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE && userAction.user.walletAddress !== walletAddress) {
          otherApproveAction.push(userAction);
        }
        if (userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE && userAction.user.walletAddress === walletAddress) {
          delete signingData.defaultSigningStrategy.APPROVE;
          delete signingData.eip712SigningStrategy.APPROVE;
        }
      }
      // get past transactions
      // const pastTransactionCount = await transactionRepository.findPastTransactionsByAccountId(
      //   transactionInfo.accountId,
      //   transactionInfo.createdAt,
      //   organisationId
      // );
      const coinshiftNonce = metadata?.input?.APPROVE?.nonce ?? 0;
      const blockChainNonce = await gnosisService.getTransactionNonce({
        safeAddress: accountAddress,
        networkId,
        organisationId,
      });

      // append approve execute object in signin data only once
      if (
        transactionInfo.executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED &&
        blockChainNonce === coinshiftNonce &&
        otherApproveAction.length + 1 >= threshold &&
        currentOwnerSigningAddress
      ) {
        signingData = await _generateSigninData({
          userActions,
          operations,
          currentOwnerSigningAddress,
          networkId,
          accountAddress,
          metadata,
          signingData,
          action: TRANSACTION.USER_ACTION_STATUS.APPROVE,
          confirmationStep: TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE,
        });
      }
      // append reject execute object in signin data only once
      if (
        transactionInfo.executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED &&
        blockChainNonce === coinshiftNonce &&
        otherRejectAction.length + 1 >= threshold &&
        currentOwnerSigningAddress
      ) {
        signingData = await _generateSigninData({
          userActions,
          operations,
          currentOwnerSigningAddress,
          networkId,
          accountAddress,
          metadata,
          signingData,
          action: TRANSACTION.USER_ACTION_STATUS.REJECT,
          confirmationStep: TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE,
        });
      }

      if (transactionInfo.organisationId !== organisationId) {
        delete transactionInfo.feMetaData;
      }

      if (owners.includes(walletAddress)) {
        return { transactionInfo, signingData };
      }
      return { transactionInfo };
    };

    // used for gnosis, dont use this
    const getTransactions = async ({ accountId }) => {
      const transactionInfoList = await transactionRepository.findTransactionsByAccountId(accountId);
      if (!transactionInfoList) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${accountId}`);
      }
      return transactionInfoList;
    };

    const findAllTransactionsBy = async (filters) => {
      const { organisationId } = filters;
      let [isHistory, isRecentTransaction, isGnosisTransaction, order] = [false, false, false, 'DESC'];
      let orderBy = sequelize.fn('COALESCE', sequelize.col('proposedAt'), sequelize.col('createdAt'));

      const statusEnum = {
        QUEUED: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
        HISTORY: [TRANSACTION.EXECUTION_STATUS.SUCCESSFUL, TRANSACTION.EXECUTION_STATUS.FAILED, TRANSACTION.EXECUTION_STATUS.REJECTED],
        PROPOSAL: [TRANSACTION.EXECUTION_STATUS.PROPOSAL],
        DISCARD: [TRANSACTION.EXECUTION_STATUS.DISCARD],
      };
      const orderByEnum = {
        QUEUED: 'createdAt',
        HISTORY: 'createdAt',
        PROPOSAL: 'proposedAt',
        DISCARD: 'proposedAt',
      };
      filters.origin = { [Op.notIn]: [TRANSACTION.ORIGIN.GNOSIS_API] };
      if (filters.status && Object.keys(statusEnum).includes(filters.status)) {
        const statuses = statusEnum[filters.status.toUpperCase()];
        orderBy = orderByEnum[filters.status.toUpperCase()] ?? 'createdAt';
        if (filters.status === 'HISTORY') {
          isHistory = true;
          delete filters.organisationId;
          // FORM FILTER WHERE CLAUSE OPTIONALLY
        } else if (['QUEUED'].includes(filters.status)) {
          delete filters.organisationId;
          isGnosisTransaction = true;
        }
        filters.status = statuses;
      } else {
        isRecentTransaction = true;
      }
      if (filters.accountAddresses) {
        const accounts = await accountService.findAccountByAccountAddressesNetworkId(filters.accountAddresses);
        filters.accountId = accounts.map((account) => account.id);
      }
      let sequelizeWhere = utils.generateSequelizeWhereObj(filters, sequelizeSearch.transactionSearch);
      if (isHistory) {
        if (filters.accountAddresses) {
          const accountNetworkArr = [];
          for (const filterItem of filters.accountAddresses) {
            const [networkId, accountAddress] = filterItem.split('_');
            accountNetworkArr.push({ network_id: networkId, account_address: accountAddress });
          }
          const accounts = await accountService.findByAccountAddressNetworkId({ [Op.or]: accountNetworkArr });
          const accountIds = accounts.map((account) => account.id);
          filters.accountIds = accountIds;
        }
        const myFilters = transactionUtilService.generateFilterWhereClause(filters);
        sequelizeWhere[Op.and] = myFilters;
        if (filters.accountId) {
          sequelizeWhere = {
            [Op.or]: [
              sequelizeWhere,
              {
                execution_status: TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                accountId: filters.accountId,
                [Op.and]: myFilters,
              },
              {
                execution_status: [
                  TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                  TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
                  TRANSACTION.EXECUTION_STATUS.REJECTED,
                  TRANSACTION.EXECUTION_STATUS.FAILED,
                ],
                origin: TRANSACTION.ORIGIN.GNOSIS_API,
                accountId: filters.accountId,
                [Op.and]: myFilters,
              },
            ],
          };
        } else {
          sequelizeWhere = {
            [Op.or]: [
              sequelizeWhere,
              {
                execution_status: TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                [Op.and]: myFilters,
              },
              {
                execution_status: [
                  TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                  TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
                  TRANSACTION.EXECUTION_STATUS.REJECTED,
                  TRANSACTION.EXECUTION_STATUS.FAILED,
                ],
                origin: TRANSACTION.ORIGIN.GNOSIS_API,
                [Op.and]: myFilters,
              },
            ],
          };
        }
      } else if (isRecentTransaction) {
        sequelizeWhere = {
          [Op.or]: [
            {
              execution_status: [
                TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
                TRANSACTION.EXECUTION_STATUS.REJECTED,
                TRANSACTION.EXECUTION_STATUS.FAILED,
                TRANSACTION.EXECUTION_STATUS.PROPOSAL,
              ],
              accountId: filters.accountId,
            },
            {
              execution_status: [
                TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                TRANSACTION.EXECUTION_STATUS.CREATED,
                TRANSACTION.EXECUTION_STATUS.SUBMITTED,
              ],
              organisationId,
              accountId: filters.accountId,
            },
            {
              execution_status: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
              origin: TRANSACTION.ORIGIN.GNOSIS_API,
              accountId: filters.accountId,
            },
            {
              execution_status: [
                TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
                TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
                TRANSACTION.EXECUTION_STATUS.REJECTED,
                TRANSACTION.EXECUTION_STATUS.FAILED,
              ],
              accountId: filters.accountId,
            },
          ],
        };
      } else if (isGnosisTransaction) {
        orderBy = 'metadata.input,APPROVE.nonce';
        order = 'ASC';
        sequelizeWhere = {
          [Op.or]: [
            sequelizeWhere,
            {
              execution_status: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
              origin: TRANSACTION.ORIGIN.GNOSIS_API,
              accountId: filters.accountId,
            },
          ],
        };
      }
      const { offset, limit } = cls.getPagination();
      const transactionDetails = await transactionRepository.findAndCountAll(
        [
          'id',
          'organisationId',
          'accountId',
          'transactionHash',
          'transactionType',
          'transactionFee',
          'executionStatus',
          'initiatedAt',
          'initiatedBy',
          'executedAt',
          'executedBy',
          'proposedAt',
          'proposedBy',
          'direction',
          'executionPlatform',
          'origin',
          'createdBy',
          'createdAt',
          'metadata',
        ],
        sequelizeWhere,
        orderBy,
        limit,
        offset,
        order
      );
      const [transactionInitiatorMap, accountIds, transactionFiatBalanceMap] = [new Map(), [], new Map()];
      const [createdByIds, initiatedByIds, proposedByIds, executedByIds] = [[], [], [], []];
      let userActionCountObj = {};
      const transactionObj = new Map(transactionDetails.map((transactionDetail) => [transactionDetail.id, transactionDetail.createdBy]));
      const transactionIds = [];
      const count = await transactionRepository.count(sequelizeWhere);
      for (const [index, transactionDet] of transactionDetails.entries()) {
        const transactionDetail = transactionDet.get({ plain: true });
        transactionInitiatorMap.set(transactionDetail.id, transactionDetail.createdBy);
        accountIds.push(transactionDetail.accountId);
        transactionIds.push(transactionDetail.id);
        transactionDetail.createdBy && createdByIds.push(transactionDetail.createdBy);
        transactionDetail.initiatedBy && initiatedByIds.push(transactionDetail.initiatedBy);
        transactionDetail.proposedBy && proposedByIds.push(transactionDetail.proposedBy);
        transactionDetail.executedBy && executedByIds.push(transactionDetail.executedBy);
        userActionCountObj[transactionDetail.id] = { approvedCount: 0, rejectedCount: 0 };
        transactionFiatBalanceMap.set(transactionDetail.id, 0);
        delete transactionDetail.transaction_operations;
        delete transactionDetail.account;
        delete transactionDetail.entity_tag;
        transactionDetails[index] = transactionDetail;
      }
      const transactionNotesMap = new Map();
      const transactionNotes = await transactionNotesService.getTransactionByTransactionIdOrgId({
        transactionId: transactionIds,
        organisationId,
      });
      for (const transactionNote of transactionNotes) {
        transactionNotesMap.set(transactionNote.transactionId, transactionNote.notes);
      }
      userActionCountObj = await transactionUserService.getUserActionCountByTransactionIds(userActionCountObj);
      const transactionOperationsMap = await transactionOperationService.getOperationsByTransactionIds(
        Array.from(transactionInitiatorMap.keys()),
        transactionFiatBalanceMap
      );
      const uniqueAccountIds = Array.from(new Set(accountIds));
      const accountMap = await organisationAccountService.getAccountMapByAccountIds(uniqueAccountIds, organisationId);
      const tagMap = await entityTaggingService.getResourceTagByEntityIdsOrganisationId({
        ids: Array.from(transactionObj.keys()),
        organisationId,
      });
      const userMap = await userService.getUserMapByUserIds([...createdByIds, ...initiatedByIds, ...proposedByIds, ...executedByIds]);
      for (const transactionDetail of transactionDetails) {
        transactionDetail.actionsCount = userActionCountObj[transactionDetail.id];
        transactionDetail.operations = transactionOperationsMap.get(transactionDetail.id);
        transactionDetail.transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT &&
          (transactionDetail.streamType = transactionOperationsMap.get(transactionDetail.id)?.[0]?.type);
        transactionDetail.totalFiatBalance = transactionFiatBalanceMap.get(transactionDetail.id);
        transactionDetail.tags = tagMap.get(transactionDetail.id) ?? [];
        transactionDetail.account = accountMap.get(transactionDetail.accountId) ?? {};
        transactionDetail.createdBy = userMap.get(transactionDetail.createdBy) ?? {};
        transactionDetail.initiatedBy = userMap.get(transactionDetail.initiatedBy) ?? {};
        transactionDetail.proposedBy = userMap.get(transactionDetail.proposedBy) ?? {};
        transactionDetail.executedBy = userMap.get(transactionDetail.executedBy) ?? {};
        transactionDetail.notes = transactionNotesMap.get(transactionDetail.id) ?? '';
        // filters

        // organisation_id, account_id, from(contact || account) (outgoing), to (contact || account) (incoming)
        // tags,assets,payment_mode(transaction type), include_external_transactions (origin),
        // transaction_type will be transaction operation type,
        // status will be execution status

        // for zapper, we have transaction type as incoming, outgoing, exchange as transaction type.
        // for coinshift transaction, we have mass payout, stream payout.

        if (organisationId !== transactionDetail.organisationId) {
          delete transactionDetail?.createdBy?.email;
          delete transactionDetail?.createdBy?.name;

          delete transactionDetail?.initiatedBy?.email;
          delete transactionDetail?.initiatedBy?.name;

          delete transactionDetail?.proposedBy?.email;
          delete transactionDetail?.proposedBy?.name;

          delete transactionDetail?.executedBy?.email;
          delete transactionDetail?.executedBy?.name;

          if (transactionDetail.operations) {
            for (const operation of transactionDetail.operations) {
              delete operation?.details?.metaInfo?.name;
            }
          }
        }

        delete transactionDetail.accountId;
        delete transactionDetail.organisationId;
      }
      return { count, rows: transactionDetails };
    };

    const getTransactionsReport = async (filters, user) => {
      const organisationId = user.organisation.id;

      if (!filters.accountAddresses) {
        // get accounts from database
        const accounts = await sequelize.query(
          `SELECT account.account_address as accountAddress, account.network_id as networkId FROM organisation_account join account on organisation_account.account_id = account.id WHERE organisation_account.organisation_id = '${organisationId}' and organisation_account.is_active = true;`,
          { type: sequelize.QueryTypes.SELECT }
        );
        filters.accountAddresses = accounts.map(({ accountAddress, networkId }) => `${networkId}_${accountAddress}`);
      }

      const { rows } = await findAllTransactionsBy({
        ...filters,
        organisationId,
        offset: 0,
        limit: Number.MAX_SAFE_INTEGER,
      });
      const contacts = (await contactService.getAllContactsByOrgId({ organisationId: user.organisation.id, searchParams: {} })).rows;

      await Promise.all(
        rows.map(async (e) => {
          const networkId = e?.account?.networkId;

          let date;
          if (e.executedAt) {
            date = moment.momentify(e.executedAt);
          } else {
            let retry = 5;
            const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
            let receipt = await web3RpcInstance.eth.getTransactionReceipt(e.transactionHash);
            while (!receipt) {
              receipt = await web3RpcInstance.eth.getTransactionReceipt(e.transactionHash);
              await utils.sleep(2000);
              retry--;
              if (retry === 0) {
                break;
              }
            }
            if (receipt) {
              const { blockNumber } = receipt;
              const block = await web3RpcInstance.eth.getBlock(blockNumber);
              date = moment.timestampToMomentDate(block.timestamp * 1000);
              await transactionRepository.update({ executedAt: moment.formatDate(date, 'YYYY-MM-DD HH:mm:ss') }, e.id);
            } else {
              logger.error(`Could not get receipt for transaction hash ${e.transactionHash} on network:${networkId}`);
            }
          }
          if (date) {
            e.date = moment.formatDate(date.utc(), 'MMM-DD-YYYY');
            e.time = moment.formatDate(date.utc(), 'HH:mm:ss');
          } else {
            e.date = '';
            e.time = '';
          }

          e.accountName = e?.account?.accountName;
          e.accountAddress = `${config.networks[networkId].shortName}:${e?.account?.accountAddress}`;
          e.walletAddress = e?.createdBy?.walletAddress;

          let fromAddresses = (e?.operations ?? [])
            .filter(({ type }) => type === 'ERC20_INCOMING')
            .map(({ details: { to } }) => to)
            .filter((i) => i);
          // make it unique
          fromAddresses = uniq(fromAddresses);

          e.from = fromAddresses.join('\n');
          e.fromNames = fromAddresses
            .map(
              (fromAddress) =>
                contacts.find(({ address, networks }) => fromAddress === address && (!networks ? true : networks.includes(networkId)))?.name ?? ''
            )
            .join('\n');

          const erc20OutgoingAddresses = (e?.operations ?? [])
            .filter(({ type }) => type === 'ERC20_OUTGOING')
            .map(({ details: { to } }) => to)
            .filter((i) => i);
          const superFluidOutgoingStreamAddresses = (e?.operations ?? [])
            .filter(({ type }) => type === 'SUPER_TOKEN_OUTGOING_STREAM')
            .map(({ details: { to } }) => to)
            .filter((i) => i);

          const toAddresses = [...erc20OutgoingAddresses, ...superFluidOutgoingStreamAddresses];

          e.toNames = toAddresses
            .map((toAddress) => {
              const contact = contacts.find(({ address }) => toAddress.toUpperCase() === address.toUpperCase());
              if (!contact) {
                return '';
              }
              if (contact.networks) {
                return contact.networks.includes(networkId) ? contact.name : '';
              }
              return contact?.name ?? '';
            })
            .join('\n');

          e.to = toAddresses.join('\n');

          const tokens = Array.from(new Set((e?.operations ?? []).map((operation) => operation?.details?.token?.symbol).filter((token) => token)));

          e.symbol = tokens.join('\n');

          e.amount = tokens
            .map((token) =>
              (e?.operations ?? [])
                .filter((operation) => operation?.details?.token?.symbol === token)
                .map(({ details: { amount }, type }) => (type === 'ERC20_INCOMING' ? amount : -amount))
                .reduce((a, b) => bigNumber.add(a, b), bigNumber.wrap(0))
                .toFixed(8)
            )
            .join('\n');

          e.link = `${config.networks[networkId]?.exploreUrl}${e.transactionHash}`;

          e.origin = transactionUtilService.getTransactionOrigin(e.origin);

          e.fiatCurrency = 'USD';

          e.transactionFeeInToken = nativeTokenUtilService.getNativeTokenInfo(networkId)?.symbol;

          e.tags = (e?.tags ?? []).map(({ label }) => label).join(', ');

          e.totalFiatBalance = e.direction.includes('OUTGOING') ? -e.totalFiatBalance : e.totalFiatBalance;

          if (e.walletAddress) {
            try {
              const createdByUser = await userService.findUserByUserId(e.createdBy.id);
              if (createdByUser) {
                const userOrgMappingExists = await userOrganisationRepository.findBy(['id'], {
                  userId: createdByUser.id,
                  organisationId,
                  isActive: true,
                  status: [ORGANISATION_STATUS.CREATED],
                });
                e.createdByName = userOrgMappingExists ? createdByUser?.name ?? '' : '';
              } else {
                e.createdByName = '';
              }
            } catch (error) {
              logger.error(error);
            }
          }

          if (e.direction === 'INCOMING') {
            e.transactionFee = 0;
          }

          if (e.direction === 'OUTGOING' && fromAddresses.length === 0) {
            e.from = e?.account?.accountAddress ?? '';
          }

          if (e.direction === 'INCOMING' && toAddresses.length === 0) {
            e.to = e?.account?.accountAddress ?? '';
            e.toNames = e?.account?.accountName ?? '';
          }

          if (['FAILED', 'REJECTED'].includes(e.executionStatus)) {
            e.amount = 0;
            e.totalFiatBalance = 0;
          }
        })
      );

      return parse(rows, {
        fields: [
          { value: 'date', label: 'Executed Date' },
          { value: 'time', label: 'Executed Time' },
          { value: 'accountName', label: 'Safe name' },
          { value: 'accountAddress', label: 'Safe Address' },
          { value: 'origin', label: 'Origin' },
          { value: 'transactionType', label: 'Transaction Type' },
          // { value: 'direction', label: 'Transaction Type' },
          // { value: 'transactionType', label: 'Transaction Mode' },
          { value: 'executionStatus', label: 'Status' },
          { value: 'symbol', label: 'Token' },
          { value: 'amount', label: 'Total amount spent(in Token)' },
          { value: 'totalFiatBalance', label: 'Total amount spent(in fiat)' },
          { value: 'fiatCurrency', label: 'Fiat Currency' }, // pending
          { value: 'transactionFee', label: 'Transaction Fees' }, // should be negative
          { value: 'transactionFeeInToken', label: 'Transaction Fees Token' },
          { value: 'from', label: 'From Address' },
          { value: 'toNames', label: 'To' },
          { value: 'to', label: 'To Address' },
          { value: 'createdByName', label: 'Created By Name' },
          { value: 'walletAddress', label: 'Created By Address' },
          { value: 'tags', label: 'Label' },
          { value: 'notes', label: 'Note' },
          { value: 'transactionHash', label: 'Transaction Hash' },
          { value: 'link', label: 'Explorer URL' },
        ],
      });
    };

    const updateTransaction = async (data) => {
      const {
        body: { notes = '', tagIds },
        transactionId,
        loggedInUser: {
          organisation: { id: organisationId },
        },
      } = data;
      let transactionDetails = await transactionRepository.findBy(['id', 'organisationId', 'executionStatus'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      if (transactionDetails && transactionId && tagIds) {
        await entityTaggingService.addResourceTaggingByIds(transactionId, TAG_TYPES.TRANSACTION, tagIds, organisationId);
      }
      await transactionNotesService.createOrUpdate({ notes: xss(notes), transactionId, organisationId });
    };

    const updateTransactionNotes = async (data) => {
      const {
        body: { notes = '' },
        transactionId,
        loggedInUser: {
          organisation: { id: organisationId },
        },
      } = data;
      let transactionDetails = await transactionRepository.findBy(['id', 'organisationId', 'executionStatus'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      await transactionNotesService.createOrUpdate({ notes: xss(notes), transactionId, organisationId });
    };

    const updateTransactionTags = async (data) => {
      const {
        body: { tagIds },
        transactionId,
        loggedInUser: {
          organisation: { id: organisationId },
        },
      } = data;
      let transactionDetails = await transactionRepository.findBy(['id', 'organisationId', 'executionStatus'], {
        id: transactionId,
      });
      if (!transactionDetails) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transaction not exist for given ${transactionId}`);
      }
      transactionDetails = transactionDetails.get({ plain: true });
      if (transactionDetails && transactionId && tagIds) {
        await entityTaggingService.addResourceTaggingByIds(transactionId, TAG_TYPES.TRANSACTION, tagIds, organisationId);
      }
    };

    const updateTransactionMetadata = (metadata, transactionId) => transactionRepository.update(metadata, transactionId);

    const getSubmittedTransactions = () => transactionRepository.getSubmittedTransaction();

    const findTransactionById = (attr, transactionId) => transactionRepository.findBy(attr, { id: transactionId });

    const getContractABI = async ({ query }) => {
      const { address, networkId = 137 } = query;
      try {
        const { explorerApiUrl, explorerApiKey } = config.networks[networkId];
        if (explorerApiKey && explorerApiUrl) {
          const apiResponse = await httpClient.get({
            url: explorerApiUrl,
            data: {
              module: 'contract',
              action: 'getabi',
              apikey: explorerApiKey,
              address,
            },
          });
          if (apiResponse.status === 200 && apiResponse.data) {
            const { result } = apiResponse.data;
            try {
              return JSON.parse(result);
            } catch (err) {
              logger.error(err);
              throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Could not parse JSON');
            }
          }
        }
        return null;
      } catch (error) {
        logger.error(error);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Could not fetch ABI');
      }
    };

    const decodeTransactionData = async (data) => evmDataDecodingService.decode(data);

    const findTransactionByTransactionHashNetworkIdOrigin = ({ transactionHash, networkId, origin }) =>
      transactionRepository.findTransactionByTransactionHashNetworkIdOrigin(transactionHash, networkId, origin);

    const findTransactionByTransactionHashNetworkId = ({ transactionHash, networkId }) =>
      transactionRepository.findTransactionByTransactionHashNetworkId(transactionHash, networkId);

    const rawTransactionCreation = (data) => transactionRepository.create(data);

    return {
      createTransaction,
      getTransactionDetails,
      captureUserAction,
      getTransactions,
      isTransactionExecutable,
      findAllTransactionsBy,
      getTransactionsReport,
      updateTransaction,
      updateTransactionTags,
      updateTransactionNotes,
      getSubmittedTransactions,
      updateTransactionMetadata,
      findTransactionById,
      decodeTransactionData,
      getContractABI,
      submitTransactionToGnosisApiEventHandler: eventService.subscribeToAppEvent(
        [events.GNOSIS_MIGRATION.SUBMIT_GNOSIS],
        submitTransactionToGnosisApi
      ),
      findTransactionByTransactionHashNetworkIdOrigin,
      findTransactionByTransactionHashNetworkId,
      rawTransactionCreation,
    };
  }
);
