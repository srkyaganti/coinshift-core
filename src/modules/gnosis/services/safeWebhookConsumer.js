const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');
const sortBy = require('lodash/sortBy');
const findLastIndex = require('lodash/findLastIndex');

module.exports = define(
  'safeWebhookConsumer',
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
    userService,
    userRepository,
  }) => {
    abiDecoder.addABI(gnosisSafeAbi);
    abiDecoder.addABI(multiSendCallOnlyAbi);

    const GNOSIS_EXECUTION_TOPICS = [constants.gnosis.EXECUTION_FAILURE_TOPIC, constants.gnosis.EXECUTION_SUCCESS_TOPIC];

    const _isBatchTransaction = ({ address, transactionReceipt }) =>
      transactionReceipt.logs.filter((log) => log.address === address && GNOSIS_EXECUTION_TOPICS.includes(log.topics[0])).length > 1;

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

    const _buildTransactionOperationsFromLogs = async ({ transactionId, logs }) => {
      // build ERC20 operations
      // build superfluid operations
      //  - super token approval
      //  - super token transfer
      //  - superfluid stream changes
      // build incoming ether operations
      // build swap operations
    };

    const _createTransactionFromOnChainData = async ({ accountId, networkId, address, transaction, safeContract }) => {
      // create transaction
      // create transaction operations
      // create transaction user actions
    };

    const _updateTransactionFromOnChainData = async ({ accountId, networkId, address, transaction, dbTransaction, safeContract }) => {
      // can add transaction operations if not exists at all, else dont touch
      // can upsert signatures
    };

    const _processOnChainTransaction = async ({ accountId, networkId, address, transaction, safeContract }) => {
      const execTransactionData = _getExecTransactionData({ input: transaction.input, nonce: transaction.nonce, safeContract });
      if (!execTransactionData.success) {
        logger.info(`transaction ${transaction.transactionHash} is not an execTransaction`);
        return;
      }

      const { isRejectTransaction, contractTransactionHash } = execTransactionData;

      const dbTransactions = await transactionRepository.getTranasactionsByAccountIdNonce({ accountId, nonce: transaction.nonce });

      if (dbTransactions.length === 0) {
        await _createTransactionFromOnChainData({ accountId, networkId, address, transaction, safeContract });
        // create transaction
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
        // update transaction
        await _updateTransactionFromOnChainData({ accountId, networkId, address, transaction, dbTransaction: matchedDbTransaction, safeContract });
      } else {
        await _createTransactionFromOnChainData({ accountId, networkId, address, transaction, safeContract });
        // create transaction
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

    const _processOnChainTransactions = async ({ accountId, networkId, address, txHash }) => {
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

      const isBatchTransaction = _isBatchTransaction({ address, transactionReceipt });
      let processableTransactions;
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

      await Promise.all(
        processableTransactions.map((t) => _processOnChainTransaction({ accountId, networkId, address, transaction: t, safeContract }))
      );
    };

    const processSafePendingTxn = async ({ accountId, networkId, address, safeTxHash }) => {
      const safeTx = await gnosisApiTransactionsService.getTransactionBySafeTxHash({ networkId, safeTxHash });


      // if safeTxn is reject txn, then we have to add reject user action to all txns with that nonce
      // create without any operations, just txn and user actions
    }

    const processExternalTransaction = async ({ accountId, networkId, address, txHash }) => {
      // if already exists - skip
      const dbTxns = await transactionRepository.findAllBy(['id'], { transactionHash: txHash, accountId }, { raw: true });
      if (dbTxns.length > 0) {
        return;
      }

      // create transaction with operations
      // no user actions
    }

    const process = async (data) => {
      const { address, chainId, type, safeTxHash, txHash } = data;

      const networkId = parseInt(chainId, 10);

      if (!constants.networkIds.includes(networkId)) {
        logger.info(`networkId ${networkId} is not supported`);
        return;
      }

      const account = await accountRepository.findBy(['id'], { address, networkId });
      if (!account) {
        logger.info(`account ${address} is not registered`);
        return;
      }

      const accountId = account.id;

      switch (type) {
        case 'EXECUTED_MULTISIG_TRANSACTION': {
          // in this case we create txns with operations from onchain logs using
          break;
        }
        case 'NEW_CONFIRMATION':
        case 'PENDING_MULTISIG_TRANSACTION': {
          await processSafePendingTxn({ accountId, networkId, address, safeTxHash });
          // in thi case we either create txn with raw data or update the txn with signatures where safeTxnHash matches
          break;
        }
        case 'INCOMING_ETHER':
        case 'INCOMING_TOKEN':
        case 'OUTGOING_TOKEN': {
          const safeMultiSigTxns = await gnosisApiTransactionsService.getMultiSigTransactions({
            networkId,
            safeAddress: address,
            filters: {
              transaction_hash: txHash,
            },
            limit: 1,
          });

          if (safeMultiSigTxns.length > 0) {
            break;
          }

          await _processOnChainTransactions({ accountId, networkId, address, txHash });
          // safeTxnHash is not present, and txnHash is present so we use onchain reconciliation to sync it
          // but it also gets triggered if there is a batch transaction and payout happened
          // so the simplest way is we check the multisig-txn with that hash and if its present we wont process it
          // this makes sure only incoming txns are processed here
          // this brings clean separation
          break;
        }
        default: {
          break;
        }
      }
    };

    const init = () =>
      awsService.registerSQSPolling({
        queueUrl: config.gnosis.webhook.queueUrl,
        callback: process,
      });

    return {
      init,
    };
  }
);
