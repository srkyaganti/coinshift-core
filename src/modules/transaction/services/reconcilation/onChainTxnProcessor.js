const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');
const sortBy = require('lodash/sortBy');
const findLastIndex = require('lodash/findLastIndex');

module.exports = define(
  'gnosisWebhookConsumer',
  ({
    awsService,
    config,
    constants,
    logger,
    gnosisApiTransactionsService,
    web3,
    accountRepository,
    transactionRepository,
    gnosisAssets: {
      latest: {
        gnosisSafe: { abi: gnosisSafeAbi },
        multiSendCallOnlyV130: { abi: multiSendCallOnlyAbi },
      },
    },
    transactionUserActionRepository,
    transactionOperationRepository,
    transactionUtilService,
    userService,
    userRepository,
    date,
  }) => {
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const GNOSIS_EXECUTION_TOPICS = [constants.gnosis.EXECUTION_FAILURE_TOPIC, constants.gnosis.EXECUTION_SUCCESS_TOPIC];

    const _isBatchTxn = ({ address, transactionReceipt }) =>
      transactionReceipt.logs.filter((log) => log.address === address && GNOSIS_EXECUTION_TOPICS.includes(log.topics[0])).length > 1;

    const _isSafeTxn = ({ address, transactionReceipt }) =>
      transactionReceipt.logs.some((log) => log.address === address && GNOSIS_EXECUTION_TOPICS.includes(log.topics[0]));

    const _splitBatchTransactionInput = ({ input: multiSendData, address }) => {
      let i = 0;
      const result = [];

      multiSendData = multiSendData.slice(2);

      while (i < multiSendData.length) {
        const to = web3.toCheckSum(`0x${multiSendData.slice(i + 2, i + 42)}`);
        const value = multiSendData.slice(i + 42, i + 106);
        const dataLength = Number(`0x${multiSendData.slice(i + 106, i + 170)}`) * 2;
        const data = `0x${multiSendData.slice(i + 170, i + 170 + dataLength)}`;
        i = i + 170 + dataLength;

        result.push({ to, value, data });
      }

      // this might contain transactions from different safes
      return result;
    };

    const _splitBatchTransactions = ({ address, transaction, transactionReceipt }) => {
      const { logs, transactionHash } = transactionReceipt;

      const encodedBatchTxns = abiDecoder.decodeMethod(transaction.input);

      if (!encodedBatchTxns || encodedBatchTxns.name !== 'multiSend') {
        return [];
      }

      const internalTxns = _splitBatchTransactionInput({ input: encodedBatchTxns.params[0].value, address });

      const internalTxnsLogs = [];

      let prevStop = 0;
      for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        if (GNOSIS_EXECUTION_TOPICS.includes(log.topics[0])) {
          internalTxnsLogs.push(logs.slice(prevStop, i));
          prevStop = i + 1;
        }
      }

      const result = [];

      internalTxns.forEach((internalTxn, index) => {
        const { to, value, data } = internalTxn;
        const { from } = transaction;

        const { logs: txnLogs } = internalTxnsLogs[index];

        result.push({
          transactionHash,
          subTransactionId: index,
          from,
          to,
          value,
          input: data,
          logs: txnLogs,
          executionStatus: transactionReceipt.status === true
            ? (txnLogs.some((log) => log.topics[0] === constants.gnosis.EXECUTION_SUCCESS_TOPIC)
              ? constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL
              : constants.TRANSACTION.EXECUTION_STATUS.FAILED)
            : constants.TRANSACTION.EXECUTION_STATUS.FAILED,
          isSafeTxn: true,
        });
      });

      return result.filter((r) => r.to === address);
    };

    const _enrichWithSafeNonceToTransactions = async ({ web3RpcInstance, safeContract, address, transactionHash, blockNumber, transactions }) => {
      const nonceAtBlock = parseInt(await safeContract.methods.nonce().call({}, blockNumber), 10);

      let logs = await web3RpcInstance.eth.getPastLogs({
        fromBlock: blockNumber,
        toBlock: blockNumber,
        address,
        topics: GNOSIS_EXECUTION_TOPICS,
      });

      // sorting logs from oldest to newest
      logs = sortBy(logs, ['blockNumber', 'transactionIndex']);

      const nonceAtTransactionHash = nonceAtBlock - logs.length + findLastIndex(logs, (log) => log.transactionHash === transactionHash) + 1;

      transactions.forEach((transaction, index) => {
        transaction.nonce = nonceAtTransactionHash - transactions.length + index;
      });
    };

    const _getExecTransactionData = async ({ input, nonce, safeContract }) => {
      const decodedData = abiDecoder.decodeMethod(input);

      if (decodedData.name !== 'execTransaction') {
        return {
          success: false,
        };
      }

      const [
        { value: to },
        { value },
        { value: data },
        { value: operation },
        { value: safeTxGas },
        { value: baseGas },
        { value: gasPrice },
        { value: gasToken },
        { value: refundReceiver },
        { value: signatures },
      ] = decodedData.params;

      const contractTransactionHash = await safeContract.methods
        .getTransactionHash(to, value || '0x', data || '0x', operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce)
        .call();

      // TODO: verify this signature breakdown logic
      const decodedSignatures = signatures
        .slice(2)
        .match(/.{1,130}/g)
        .map((signature) => ({
          signingAddress: web3.web3.eth.accounts.recover(contractTransactionHash, `0x${signature}`),
          signature,
        }));

      return {
        sucess: true,
        data: {
          to,
          value: value || '0',
          data: data || '0x',
          operation,
          safeTxGas,
          baseGas,
          gasPrice,
          gasToken,
          refundReceiver,
          signatures,
        },
        isRejectTransaction: [null, '0x'].includes(value) && [null, '0x'].includes(data),
        contractTransactionHash,
        decodedSignatures,
      };
    };

    const _buildTransactionUserActionsFromSignatures = async ({ transactionId, action, decodedSignatures }) => {
      const signingAddresses = decodedSignatures.map((signature) => signature.signingAddress);
      const dbUsers = await userRepository.findAllBy(['id', 'walletAddress'], { walletAddress: signingAddresses });
      const dbUserAddresses = dbUsers.map((dbUser) => dbUser.walletAddress);

      const signersNotPresentInDb = signingAddresses.filter((s) => !dbUserAddresses.includes(s));

      const newUsers = signersNotPresentInDb.map((walletAddress) => ({
        walletAddress,
        name: '',
        user_additional_info: { isVerified: 0 },
      }));
      const newUserSequelizeRes = await userService.bulkCreateUsers(newUsers);

      const walletAddressUserIdMap = new Map();
      dbUsers.forEach((dbUser) => {
        walletAddressUserIdMap.set(dbUser.walletAddress, dbUser.id);
      });
      newUserSequelizeRes.forEach((newUser) => {
        walletAddressUserIdMap.set(newUser.walletAddress, newUser.id);
      });

      return decodedSignatures.map(({ signature, signingAddress }) => ({
        transactionId,
        action,
        userId: walletAddressUserIdMap.get(signingAddress),
        signature,
        signingAddress,
      }));
    };

    const _buildTxnOperations = async ({ logs }) => {
      // build ERC20 operations
      // build superfluid operations
      //  - super token approval
      //  - super token transfer
      //  - superfluid stream changes
      // build incoming ether operations
      // build swap operations
    };

    const _buildTxnUserActions = async ({ transaction }) => {
      if (!transaction.isSafeTxn) {
        return [];
      }

      // TODO: build user actions and send to db
      return [];
    }

    const _createTxn = async ({ accountId, networkId, address, transaction, safeContract, execTransactionData }) => {
      const {
        transactionHash,
        subTransactionId,
        executionStatus,
        transactionFee,
        metadata,// TODO: get this
        signingData,// TODO: get this
        createdAt,
        executedAt,
        submittedAt,
        logs,
      } = transaction

      const txnOperations = _buildTxnOperations({ logs });
      const txnUserActions = _buildTxnUserActions({ transaction }); // TODO: merge this with txnuser actions below

      const dbTxn = await transactionRepository.create({
        accountId,
        transactionHash,
        subTransactionId,
        origin: constants.TRANSACTION.ORIGIN.GNOSIS_WEBHOOK_WITH_ONCHAIN_TXN,
        executionPlatform: constants.TRANSACTION.EXECUTION_PLATFORM.GNOSIS,
        direction: execTransactionData ? constants.TRANSACTION.DIRECTION.OUTGOING : constants.TRANSACTION.DIRECTION.INCOMING, // TODO: add this based on operations
        executionStatus,
        transactionFee,
        metadata,
        signingData,
        createdAt,
        executedAt,
        submittedAt,
        transactionType: constants.TRANSACTION.TRANSACTION_TYPES.UNKNOWN // TODO: add this based on operations
      });

      const transactionId = dbTxn.id;



      const action = execTransactionData.isRejectTransaction
        ? constants.TRANSACTION.USER_ACTION_STATUS.REJECT
        : constants.TRANSACTION.USER_ACTION_STATUS.APPROVE;

      const txnUserActions = await _buildTransactionUserActionsFromSignatures({
        transactionId: transactionId,
        action,
        decodedSignatures,

      }
      // create transaction
      // create transaction operations
      // create transaction user actions
    };

    const _updateTxn = async ({ accountId, networkId, address, transaction, dbTransaction, safeContract }) => {
      // can add transaction operations if not exists at all, else dont touch
      // can upsert signatures
    };

    const _processSafeTxn = async ({ accountId, networkId, address, transaction, safeContract }) => {
      const execTransactionData = _getExecTransactionData({ input: transaction.input, nonce: transaction.nonce, safeContract });

      if (!execTransactionData.success) {
        logger.info(`transaction ${transaction.transactionHash} is not an execTransaction`);
        return;
      }

      const { isRejectTransaction, contractTransactionHash } = execTransactionData;

      const dbTransactions = await transactionRepository.getTransactionsByAccountIdNonce({ accountId, nonce: transaction.nonce });

      if (dbTransactions.length === 0) {
        await _createTxn({ accountId, networkId, address, transaction, safeContract, execTransactionData });
        return;
      }

      if (isRejectTransaction) {
        await transactionRepository.update(
          {
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.REJECTED,
          },
          dbTransactions.map((dbTransaction) => dbTransaction.id)
        );
        return;
      }

      const matchedDbTransaction = dbTransactions.find(
        (dbTransaction) =>
          dbTransaction.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash === contractTransactionHash
      );
      if (matchedDbTransaction) {
        await _updateTxn({ accountId, networkId, address, transaction, dbTransaction: matchedDbTransaction, safeContract });
      } else {
        await _createTxn({ accountId, networkId, address, transaction, safeContract });
      }

      const notMatchedDbTransactions = dbTransactions.filter(
        (dbTransaction) =>
          dbTransaction.metadata.input[constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].contractTransactionHash !== contractTransactionHash
      );
      if (notMatchedDbTransactions.length !== 0) {
        await transactionRepository.update(
          {
            executionStatus: constants.TRANSACTION.EXECUTION_STATUS.NOT_EXECUTABLE,
            // any incorrectly matched transaction will be marked as NOT_EXECUTABLE and transactionHash will be cleared
            transactionHash: null,
            subTransactionId: null,
          },
          dbTransactions.map((dbTransaction) => dbTransaction.id)
        );
      }
    };

    const _processTxn = async ({ isSafeTxn, accountId, networkId, address, transaction, safeContract }) => {
      if (isSafeTxn) {
        await _processSafeTxn({ accountId, networkId, address, transaction, safeContract });
      } else {
        await _processNonSafeTxn({ accountId, networkId, address, transaction, safeContract });
      }

    };

    const processOnChainTransactions = async ({ accountId, networkId, address, txHash }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const safeContract = new web3RpcInstance.eth.Contract(gnosisSafeAbi, address);

      const [transaction, transactionReceipt] = await Promise.all([
        web3RpcInstance.eth.getTransaction(txHash),
        web3RpcInstance.eth.getTransactionReceipt(txHash),
      ]);

      if (!transactionReceipt || !transaction) {
        logger.info(`transaction not found for txHash ${txHash}`);
        return;
      }

      const { transactionHash, blockNumber } = transactionReceipt;

      let processableTransactions;

      const isSafeTxn = _isSafeTxn({ address, transactionReceipt });

      if (isSafeTxn) {
        const isBatchTransaction = _isBatchTxn({ address, transactionReceipt });
        if (isBatchTransaction) {
          processableTransactions = _splitBatchTransactions({ address, transaction, transactionReceipt });
        } else {
          processableTransactions = [
            {
              transactionHash,
              subTransactionId: 0,
              from: transaction.from,
              to: transaction.to,
              value: transaction.value,
              input: transaction.input,
              logs: transactionReceipt.logs,
              executionStatus: transactionReceipt.status === true
                ? (transactionReceipt.logs.some((log) => log.topics[0] === constants.gnosis.EXECUTION_SUCCESS_TOPIC)
                  ? constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL
                  : constants.TRANSACTION.EXECUTION_STATUS.FAILED)
                : constants.TRANSACTION.EXECUTION_STATUS.FAILED,
              isSafeTxn: true,
            },
          ];
        }

        await _enrichWithSafeNonceToTransactions({
          web3RpcInstance,
          safeContract,
          networkId,
          address,
          transactionHash,
          blockNumber,
          transactions: processableTransactions,
        });
      } else {
        const safeTxns = gnosisApiTransactionsService.getMultiSigTransactions({
          networkId,
          safeAddress: address,
          filters: {
            failed: true,
            executed: true,
            transaction_hash: transactionHash,
          }
        });
        // if there are any failed transactions with a given txn hash
        // it means that the txns failed and this isSafeTxn was unable to be verified
        // how do we deal with this?
        // I should not create a new txn for this
        // if a txn already exists for given safeTxnHashes inside these txns
        // I will update them


        processableTransactions = [
          {
            transactionHash,
            subTransactionId: 0,
            from: transaction.from,
            to: transaction.to,
            value: transaction.value,
            input: transaction.input,
            logs: transactionReceipt.logs,
            executionStatus: transactionReceipt.status === true
              ? constants.TRANSACTION.EXECUTION_STATUS.SUCCESSFUL
              : constants.TRANSACTION.EXECUTION_STATUS.FAILED,
            isSafeTxn: false,
          },
        ];
      }

      // enrichment - createdAt, submittedAt, executedAt, transactionFee
      const block = await web3RpcInstance.eth.getBlock(transactionReceipt.blockNumber);
      const { timestamp: blockTimestamp } = block;
      const executedAt = date.timestampToDate(blockTimestamp);
      const transactionFee = transactionUtilService.calculateTransactionFeeFromTxnReceipt(networkId, transactionReceipt);
      processableTransactions.forEach((transaction) => {
        transaction.createdAt = executedAt;
        transaction.submittedAt = executedAt;
        transaction.executedAt = executedAt;
        transaction.transactionFee = transactionFee;
      });

      await Promise.all(processableTransactions.map((t) => _processTxn({ isSafeTxn, accountId, networkId, address, transaction: t, safeContract })));
    };

    return {
      processOnChainTransactions,
    };
  }
);
