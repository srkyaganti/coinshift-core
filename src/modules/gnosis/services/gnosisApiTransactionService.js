const { define } = require('src/containerHelper');

module.exports = define(
  'gnosisApiTransactionsService',
  ({
    logger,
    constants: {
      networkTypes: { EVM },
      networkIds: supportedNetworkIds,
      gnosisApis,
      INVALID_REQUEST,
      GNOSIS_API_FAILURE,
      TRANSACTION,
      ZERO_ADDRESS,
      http: { PROXY_MODE },
    },
    CustomError,
    httpClient,
    transactionRepository,
    web3,
    config,
    gnosisAssets,
    transactionUserActionRepository,
    signingService,
    userService,
    transactionUserService,
    sequelize: { sequelize },
  }) => {
    const SIMPLE_SIGN = 'simpleSign';
    const EIP_721_SIGN = 'eip712Sign';

    const getContractTransactionHash = async ({
      networkId,
      safeAddress,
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
    }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const contract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.gnosisSafe.abi, safeAddress);
      return contract.methods.getTransactionHash(to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce).call();
    };

    const getTransactionBySafeTxHash = async ({ safeTxHash, networkId }) => {
      try {
        const url = `${gnosisApis[networkId]}/multisig-transactions/${safeTxHash}/`;

        const response = await httpClient.get({
          url,
          headers: {
            accept: 'application/json',
            'Content-Type': 'application/json',
          },
          options: {
            proxyConfig: {
              mode: 'REQUEST_RESPONSE',
            },
          },
        });

        if (response.status !== 200) {
          return {
            success: false,
            error: `request failed with status ${response.status}`,
          };
        }
        return {
          success: true,
          transaction: response.data,
        };
      } catch (error) {
        console.error(error);
        return {
          success: false,
          error,
        };
      }
    };

    const getTransaction = async ({
      to,
      value,
      data,
      operation,
      gasToken,
      safeTxGas,
      baseGas,
      safeAddress,
      gasPrice,
      refundReceiver,
      nonce,
      contractTransactionHash,
      networkId,
    }) => {
      const safeTxHash =
        contractTransactionHash ??
        (await getContractTransactionHash({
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
          networkId,
          safeAddress,
        }));

      return getTransactionBySafeTxHash({ safeTxHash, networkId });
    };

    const getModuleTransactions = async ({ networkId, safeAddress, options }) => {
      if (supportedNetworkIds[EVM][networkId]) {
        throw new CustomError(INVALID_REQUEST.code, INVALID_REQUEST.status, `networkId: ${networkId} is not supported`);
      }

      const url = `${gnosisApis[networkId]}/safes/${safeAddress}/module-transactions`;

      const response = await httpClient.get({
        url,
        data: options,
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/json',
        },
      });

      if (response.status !== 200) {
        const errorMessage = `Failed to get gnosis module transactions for networkId: ${networkId}, safeAddress: ${safeAddress}`;
        logger.error(errorMessage);
        throw new CustomError(GNOSIS_API_FAILURE.code, GNOSIS_API_FAILURE.status, errorMessage);
      }

      return response.data.results;
    };

    const getLatestModuleTransaction = async ({ networkId, safeAddress }) => {
      const transactions = await getModuleTransactions({ networkId, safeAddress, options: { limit: 1 } });

      if (transactions.length === 0) {
        return null;
      }

      return transactions[0];
    };

    const getMultiSigTransactions = async ({ networkId, safeAddress, filters = {} }) => {
      const url = `${gnosisApis[networkId]}/safes/${safeAddress}/multisig-transactions`;

      const response = await httpClient.get({
        url,
        data: filters,
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/json',
        },
      });

      if (response.status !== 200) {
        const errorMessage = `Failed to get gnosis multisig transactions for networkId: ${networkId}, safeAddress: ${safeAddress}`;
        logger.error(errorMessage);
        throw new CustomError(GNOSIS_API_FAILURE.code, GNOSIS_API_FAILURE.status, errorMessage);
      }

      return response.data.results;
    };

    const getLatestMultiSigTransaction = async ({ networkId, safeAddress }) => {
      const transactions = await getMultiSigTransactions({
        networkId,
        safeAddress,
        filters: { limit: 1, trusted: true, has_confirmations: true },
      });

      if (transactions.length === 0) {
        return null;
      }

      return transactions[0];
    };

    const submitTransaction = async ({ networkId, safeAddress, transactionData }) => {
      const url = `${gnosisApis[networkId]}/safes/${safeAddress}/multisig-transactions/`;

      const {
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
        signature,
        sender,
      } = transactionData;

      const gnosisTransaction = {
        safe: safeAddress,
        to: web3.toCheckSum(to),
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
        signature,
        origin: refundReceiver,
      };

      try {
        await httpClient.post({
          url,
          data: gnosisTransaction,
          headers: {
            accept: 'application/json',
            'Content-Type': 'application/json',
          },
        });
        logger.info(`Transaction synced successfully to gnosis for safeAddress: ${safeAddress} and networkId: ${networkId}`);
      } catch (error) {
        logger.error(`Failed to submit transaction for networkId: ${networkId}, safeAddress: ${safeAddress} with error ${error}`);
      }
    };

    const addMultiSigTransactionToDb = async ({
      accountId,
      accountAddress,
      networkId,
      gnosisMultiSigTransaction,
      rejectedTransaction,
      ownerAddressUserIdMapping,
    }) => {
      logger.info(
        `Adding multisig transaction to db for accountId: ${accountId}, accountAddress: ${accountAddress}, networkId: ${networkId} and gnosisMultiSigTransaction: ${JSON.stringify(
          gnosisMultiSigTransaction
        )}`
      );

      const approveMetadata = {
        to: gnosisMultiSigTransaction.to,
        value: Number(gnosisMultiSigTransaction.value),
        data: gnosisMultiSigTransaction.data ?? '0x',
        operation: gnosisMultiSigTransaction.operation,
        gasToken: gnosisMultiSigTransaction.gasToken,
        safeTxGas: Number(gnosisMultiSigTransaction.safeTxGas),
        baseGas: Number(gnosisMultiSigTransaction.baseGas),
        gasPrice: Number(gnosisMultiSigTransaction.gasPrice),
        refundReceiver: gnosisMultiSigTransaction.refundReceiver,
        nonce: gnosisMultiSigTransaction.nonce,
        contractTransactionHash: gnosisMultiSigTransaction.safeTxHash,
      };

      let rejectMetadata;

      if (rejectedTransaction) {
        rejectMetadata = {
          to: rejectedTransaction.to,
          value: Number(rejectedTransaction.value),
          data: rejectedTransaction.data ?? '0x',
          operation: rejectedTransaction.operation,
          gasToken: rejectedTransaction.gasToken,
          safeTxGas: Number(rejectedTransaction.safeTxGas),
          baseGas: Number(rejectedTransaction.baseGas),
          gasPrice: Number(rejectedTransaction.gasPrice),
          refundReceiver: rejectedTransaction.refundReceiver,
          nonce: rejectedTransaction.nonce,
          contractTransactionHash: rejectedTransaction.safeTxHash,
        };
      } else {
        const rejectContractTransactionHash = await getContractTransactionHash({
          networkId,
          safeAddress: accountAddress,
          to: accountAddress,
          value: 0,
          data: '0x',
          operation: 0,
          gasToken: gnosisMultiSigTransaction.gasToken,
          safeTxGas: 0,
          baseGas: 0,
          gasPrice: 0,
          refundReceiver: ZERO_ADDRESS,
          nonce: gnosisMultiSigTransaction.nonce,
        });

        rejectMetadata = {
          to: accountAddress,
          value: 0,
          data: '0x',
          operation: 0,
          gasToken: gnosisMultiSigTransaction.gasToken,
          safeTxGas: 0,
          baseGas: 0,
          gasPrice: 0,
          refundReceiver: ZERO_ADDRESS,
          nonce: gnosisMultiSigTransaction.nonce,
          contractTransactionHash: rejectContractTransactionHash,
        };
      }

      const eip712ApprovedTransactionHash = await signingService.eip712Signer({
        accountAddress,
        networkId,
        gnosisSafeVersionAbi: gnosisAssets.latest.gnosisSafe.abi,
        metadata: approveMetadata,
      });

      const eip712RejectedTransactionHash = await signingService.eip712Signer({
        accountAddress,
        networkId,
        gnosisSafeVersionAbi: gnosisAssets.latest.gnosisSafe.abi,
        metadata: rejectMetadata,
      });

      // const transactionOperations = await transactionUtilService.decorateOperations({ networkId, operations: transactionOperationsInput });
      // const transactionDirection = _getTransactionDirection({ operations: transactionOperations });
      // const transactionType = _getTransactionType({ operations: transactionOperations });

      const transactionObj = {
        accountId,
        origin: TRANSACTION.ORIGIN.GNOSIS_API,
        executionPlatform: TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED,
        direction: TRANSACTION.DIRECTION.UNKNOWN,
        transactionType: TRANSACTION.TRANSACTION_TYPES.UNKNOWN,
        createdAt: new Date(gnosisMultiSigTransaction.submissionDate),

        metadata: {
          input: {
            [TRANSACTION.USER_ACTION_STATUS.APPROVE]: approveMetadata,
            [TRANSACTION.USER_ACTION_STATUS.REJECT]: rejectMetadata,
          },
          rawTransaction: {
            to: gnosisMultiSigTransaction.to,
            value: Number(gnosisMultiSigTransaction.value),
            data: gnosisMultiSigTransaction.data,
          },
        },
        signingData: {
          defaultSigningStrategy: {
            [TRANSACTION.USER_ACTION_STATUS.APPROVE]: { type: SIMPLE_SIGN, data: gnosisMultiSigTransaction.safeTxHash },
            [TRANSACTION.USER_ACTION_STATUS.REJECT]: {
              type: SIMPLE_SIGN,
              data: rejectMetadata.contractTransactionHash,
            },
          },
          eip712SigningStrategy: {
            [TRANSACTION.USER_ACTION_STATUS.APPROVE]: { type: EIP_721_SIGN, data: eip712ApprovedTransactionHash },
            [TRANSACTION.USER_ACTION_STATUS.REJECT]: { type: EIP_721_SIGN, data: eip712RejectedTransactionHash },
          },
        },
      };

      // TODO: wrap the below inside a transaction
      const transactionCreated = await transactionRepository.create(transactionObj);
      const transactionId = transactionCreated.id;

      const userActions = [];

      (gnosisMultiSigTransaction?.confirmations ?? []).forEach((confirmation) => {
        userActions.push({
          transactionId,
          userId: ownerAddressUserIdMapping[confirmation.owner],
          signingAddress: confirmation.owner,
          signature: confirmation.signature,
          action: TRANSACTION.USER_ACTION_STATUS.APPROVE,
        });
      });

      if (rejectedTransaction) {
        (rejectedTransaction?.confirmations ?? []).forEach((confirmation) => {
          userActions.push({
            transactionId,
            userId: ownerAddressUserIdMapping[confirmation.owner],
            signingAddress: confirmation.owner,
            signature: confirmation.signature,
            action: TRANSACTION.USER_ACTION_STATUS.REJECT,
          });
        });
      }

      await transactionUserActionRepository.bulkCreate(userActions);
      // await transactionOperationService.createTransactionOperations({ transactionId, operations: transactionOperations });
    };

    const syncTransactionDetails = async ({ transaction, userActions, transactionId, action, executionStatus }) => {
      if (!transaction) {
        return;
      }

      const confirmations = transaction?.confirmations ?? [];

      if (confirmations.length === 0) {
        return;
      }

      const signerAddresses = confirmations.map(({ owner }) => owner);
      const users = await userService.findUserByWalletAddresses(signerAddresses);
      const userIds = users.map(({ id }) => id);
      const existingUserActionsWalletAddress = userActions.map(({ signingAddress }) => signingAddress);
      const overWritableUserIds = userActions
        .filter(({ userId }) => userIds.includes(userId))
        .filter(({ signingAddress, signature }) => signature !== confirmations.find((e) => e.owner === signingAddress).signature)
        .map(({ userId }) => userId);
      const newUserAction = confirmations
        .filter(({ owner }) => !existingUserActionsWalletAddress.includes(owner))
        .map(({ owner, signature }) =>
          transactionUserService.createTransactionUser({
            transactionId,
            userId: users.find(({ walletAddress }) => walletAddress === owner)?.id,
            signingAddress: owner,
            signature,
            action,
          })
        );

      const overWritableUserAction = overWritableUserIds
        .filter((userId) => {
          const userAction = userActions.find(({ userId: userActionUserId }) => userActionUserId === userId);
          const userAddress = users.find(({ id }) => id === userId)?.walletAddress;
          return userAction?.signature !== confirmations.find((e) => e.owner === userAddress).signature;
        })
        .map((userId) => {
          const userAction = userActions.find(({ userId: userActionUserId }) => userActionUserId === userId);
          userAction.signature = confirmations.find((e) => e.owner === userAction.signingAddress).signature;
          userAction.action = action;

          return transactionUserService.updateTransactionUser(userAction, userId, transactionId);
        });

      await Promise.all([...newUserAction, ...overWritableUserAction]);

      if (executionStatus === TRANSACTION.EXECUTION_STATUS.CREATED && transaction.isExecuted) {
        await sequelize.query(
          `UPDATE transaction SET execution_status = '${
            // eslint-disable-next-line no-nested-ternary
            transaction.isSuccessful
              ? action === TRANSACTION.USER_ACTION_STATUS.REJECT
                ? TRANSACTION.EXECUTION_STATUS.REJECTED
                : TRANSACTION.EXECUTION_STATUS.SUCCESSFUL
              : TRANSACTION.EXECUTION_STATUS.FAILED
          }', transaction_hash = '${transaction.transactionHash}' WHERE transaction_id = '${transactionId}';`
        );
      }
    };

    const updateMultiSigTransactionInDb = async ({ internalTransaction, gnosisMultiSigTransaction, rejectedTransaction }) => {
      const { transaction_user_actions: userActions, id: transactionId } = internalTransaction;
      const ownerApproveUserActions = Object.fromEntries((gnosisMultiSigTransaction?.confirmations ?? []).map((e) => [e.owner, e]));
      const ownerRejectUserActions = Object.fromEntries((rejectedTransaction?.confirmations ?? []).map((e) => [e.owner, e]));

      Object.entries(ownerRejectUserActions).forEach(([owner, rejectUserAction]) => {
        if (ownerApproveUserActions[owner]) {
          if (new Date(ownerApproveUserActions[owner].submissionDate).getTime() < new Date(rejectUserAction.submissionDate).getTime()) {
            delete ownerApproveUserActions[owner];
          } else {
            delete ownerRejectUserActions[owner];
          }
        }
      });

      await syncTransactionDetails({
        transaction: {
          confirmations: Object.values(ownerApproveUserActions),
          isExecuted: gnosisMultiSigTransaction?.isExecuted ?? false,
          isSuccessful: gnosisMultiSigTransaction?.isSuccessful ?? false,
        },
        userActions,
        transactionId,
        action: TRANSACTION.USER_ACTION_STATUS.APPROVE,
        executionStatus: internalTransaction.execution_status,
      });

      await syncTransactionDetails({
        transaction: {
          confirmations: Object.values(ownerRejectUserActions),
          isExecuted: rejectedTransaction?.isExecuted ?? false,
          isSuccessful: rejectedTransaction?.isSuccessful ?? false,
        },
        userActions,
        transactionId,
        action: TRANSACTION.USER_ACTION_STATUS.REJECT,
        executionStatus: internalTransaction.execution_status,
      });
    };

    const getAllTransactionsByType = async ({ type, networkId, safeAddress, url }) => {
      url = url ?? `${gnosisApis[networkId]}/safes/${safeAddress}/${type}?limit=100&offset=0`;

      const parsedUrl = new URL(url);
      const limit = parseInt(parsedUrl.searchParams.get('limit') ?? 100, 10);
      const offset = parseInt(parsedUrl.searchParams.get('offset') ?? 0, 10);

      if (limit + offset > 10_000) {
        return [];
      }

      const response = await httpClient.get({
        url,
        options: {
          proxyConfig: {
            mode: 'REQUEST_RESPONSE',
          },
        },
      });

      if (response.status !== 200) {
        const errorMessage = `Failed to get gnosis incoming transfers for networkId: ${networkId}, safeAddress: ${safeAddress}`;
        logger.error(errorMessage);
        throw new CustomError(GNOSIS_API_FAILURE.code, GNOSIS_API_FAILURE.status, errorMessage);
      }

      if (response.data.next) {
        const nextResponse = await getAllTransactionsByType({ type, networkId, safeAddress, url: response.data.next });
        return [...response.data.results, ...nextResponse];
      }

      return response.data.results;
    };

    const getAllIncomingTransactions = async ({ networkId, safeAddress, url }) =>
      getAllTransactionsByType({ type: 'incoming-transfers', networkId, safeAddress, url });

    const getAllModuleTransactions = async ({ networkId, safeAddress, url }) =>
      getAllTransactionsByType({ type: 'module-transactions', networkId, safeAddress, url });

    const getAllMultisigTransactions = async ({ networkId, safeAddress, url }) =>
      getAllTransactionsByType({ type: 'multisig-transactions', networkId, safeAddress, url });

    return {
      addMultiSigTransactionToDb,
      updateMultiSigTransactionInDb,
      getModuleTransactions,
      getLatestModuleTransaction,
      getMultiSigTransactions,
      getLatestMultiSigTransaction,
      submitTransaction,
      getTransactionBySafeTxHash,
      getTransaction,
      getAllIncomingTransactions,
      getAllModuleTransactions,
      getAllMultisigTransactions,
    };
  }
);
