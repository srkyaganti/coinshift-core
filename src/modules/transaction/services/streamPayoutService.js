const { define } = require('src/containerHelper');
const { uniqBy, uniq } = require('lodash');
const { Op } = require('sequelize');

module.exports = define(
  'streamPayoutService',
  ({
    userAccountOrganisationRepository,
    eventService,
    bigNumber,
    logger,
    streamPayoutRepository,
    date,
    constants: { STREAM_PAYOUT, RUNTIME_ERROR, events, NOTIFICATION_LIST, notifications, TRANSACTION },
    transactionUtilService,
    organisationAccountService,
    accountService,
    superTokenService,
    CustomError,
    streamPayoutUtilService,
    gelatoService,
    transactionRepository,
    userService,
    accountRepository,
  }) => {
    const validateStream = async ({ sender, receiver, tokenAddress, networkId, flowType = STREAM_PAYOUT.FLOW_TYPE.CREATE }) => {
      const superTokenInfo = await superTokenService.getSuperTokenByUnderlyingAddressAndNetworkId({ networkId, tokenAddress });
      if (!superTokenInfo) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Super token doesnt exist for this token ${tokenAddress}`);
      }
      const superToken = { symbol: superTokenInfo.symbol, address: superTokenInfo.address, decimal: superTokenInfo.decimal };
      try {
        let { deposit } = await streamPayoutUtilService.getFlow({
          operation: { details: { superToken, to: receiver, networkId } },
          accountAddress: sender,
        });
        deposit = parseFloat(deposit);
        if (flowType === STREAM_PAYOUT.FLOW_TYPE.CREATE && deposit > 0) {
          return { valid: true, message: `Same stream already exists` };
        }
        if (flowType === STREAM_PAYOUT.FLOW_TYPE.DELETE && deposit <= 0) {
          return { valid: true, message: `Stream not found to perform stop stream action` };
        }
        if (flowType === STREAM_PAYOUT.FLOW_TYPE.UPDATE && deposit <= 0) {
          return { valid: true, message: `Stream not found to perform update stream action` };
        }

        return { valid: true, message: `Stream is proper` };
      } catch (error) {
        return { valid: false, message: `Could not process` };
      }
    };

    const _createTransactionMap = async ({ organisationId }) => {
      const allTransactions = await transactionRepository.findCreatedStreamTransactionByOrgId(organisationId);
      const transactionMap = new Map();
      for (let transaction of allTransactions) {
        transaction = transaction.get({ plain: true });
        for (const operation of transaction.transaction_operations) {
          transactionMap.set(`${transaction.account.accountAddress}-${operation.details.to}-${operation.details.token.address}`, {
            transactionId: transaction.id,
            transactionHash: transaction.transactionHash,
          });
        }
      }
      return transactionMap;
    };

    const checkStreamExistence = async (data) => {
      const { sender, networkId, organisationId } = data;
      const tokenAddresses = data.receivers.map((item) => item.tokenAddress);
      const tokenMap = await superTokenService.getSuperTokenByUnderlyingAddressesAndNetworkId({ networkId, tokenAddresses });
      const transactionMap = await _createTransactionMap({ organisationId });
      return Promise.all(
        data.receivers.map((item) => {
          const superTokenInfo = tokenMap.get(item.tokenAddress);
          const superToken = { symbol: superTokenInfo.symbol, address: superTokenInfo.address, decimal: superTokenInfo.decimal };
          return streamPayoutUtilService.getFlowMap({
            operation: { details: { superToken, to: item.receiver, networkId } },
            accountAddress: sender,
            tokenAddress: superTokenInfo.network_token.address,
            transactionMap,
          });
        })
      );
    };

    const streamPayoutValidation = async ({ operations, account }) => {
      const { accountAddress, networkId } = account;
      for (const operation of operations) {
        if (
          [
            TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
            TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
          ].includes(operation.type)
        ) {
          operation.flowType = STREAM_PAYOUT.TYPE[operation.type];
        }
        const streamValidation = await validateStream({
          tokenAddress: operation.tokenAddress,
          sender: accountAddress,
          receiver: operation.to,
          flowType: operation.flowType,
          networkId,
        });
        if (!streamValidation.valid) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, streamValidation.message);
        }
      }
    };

    const createStreamPayouts = async ({ sender, accountInfo, transactionOperations, loggedInUser, networkId, transactionDetails }) => {
      const { accountAddress } = accountInfo;
      const [createStreamPayoutArr, updateStreamPayoutArr, deleteStreamPayoutArr] = [[], [], []];
      const eventName = NOTIFICATION_LIST.TRANSACTION_CONFIRMED;
      logger.info(`transactionOperations :: ${JSON.stringify({ sender, accountAddress, transactionOperations })}`);
      for (const operation of transactionOperations) {
        operation.details.flowType === STREAM_PAYOUT.FLOW_TYPE.CREATE && createStreamPayoutArr.push(operation);
        operation.details.flowType === STREAM_PAYOUT.FLOW_TYPE.DELETE && deleteStreamPayoutArr.push(operation);
        operation.details.flowType === STREAM_PAYOUT.FLOW_TYPE.UPDATE && updateStreamPayoutArr.push(operation);
      }

      if (createStreamPayoutArr.length) {
        const bulkCreateObj = [];
        for (const operation of createStreamPayoutArr) {
          // batch the call later Kamlesh using multicall
          let { timestamp } = await streamPayoutUtilService.getFlow({ operation, accountAddress });
          timestamp *= 1000;
          bulkCreateObj.push({
            sender,
            receiver: operation.details.to,
            transactionOperationId: operation.id,
            tokenAddress: operation.details.token.address,
            status: true,
            startStreamTimeStamp: timestamp,
          });
        }
        await streamPayoutRepository.bulkCreate(bulkCreateObj);
        await gelatoService.createAndSubmitTask({ operation: createStreamPayoutArr, accountId: sender, accountAddress });
      }

      if (updateStreamPayoutArr.length) {
        for (const operation of updateStreamPayoutArr) {
          const streamPayout = await streamPayoutUtilService.findStreamPayout({
            sender,
            receiver: operation.details.to,
            tokenAddress: operation.details.token.address,
            isActive: true,
          });
          if (streamPayout) {
            let { flowRate } = streamPayout.transaction_operation.details;
            // calculate previous stream streamedAmount and store it in new stream
            // flowrate will be 18 i.e in eth unit
            let { timestamp } = await streamPayoutUtilService.getFlow({ operation, accountAddress });
            timestamp *= 1000;

            const duration = date.difference(streamPayout.startStreamTimeStamp, timestamp);
            flowRate = bigNumber.wrap(flowRate);
            const currentStreamedAmount = bigNumber.wrap(duration * (flowRate / 10 ** 18)).toFixed(6);
            const streamedAmount = bigNumber.add(currentStreamedAmount, streamPayout.streamedAmount).toNumber();
            logger.info(
              `Streamed amount so far for sender ${accountAddress}, receiver ${operation.details.to} and super token ${operation.details.token.address} is ${streamedAmount} and currentStreamedAmount is ${currentStreamedAmount}`
            );
            await streamPayoutUtilService.updateStreamPayout(
              { isActive: false, currentStreamedAmount: parseFloat(currentStreamedAmount) },
              { id: streamPayout.id }
            );

            // find last row of same recoever , sender , token adress
            await streamPayoutUtilService.createStreamPayout({
              sender,
              receiver: operation.details.to,
              transactionOperationId: operation.id,
              tokenAddress: operation.details.token.address,
              isActive: true,
              startStreamTimeStamp: timestamp,
              streamedAmount: parseFloat(streamedAmount),
              currentStreamedAmount: 0,
            });
          }
        }
        await gelatoService.createAndSubmitTask({ operation: updateStreamPayoutArr, accountId: sender, accountAddress });
      }

      if (deleteStreamPayoutArr.length) {
        const tasks = [];
        for (const operation of deleteStreamPayoutArr) {
          const streamPayout = await streamPayoutUtilService.findStreamPayout({
            sender,
            receiver: operation.details.to,
            tokenAddress: operation.details.token.address,
            isActive: true,
          });
          if (streamPayout) {
            const { flowRate } = streamPayout.transaction_operation.details;
            // change here vikram once kamlesh done with repo
            tasks.push({
              networkId,
              accountAddress,
              sender,
              tokenAddress: streamPayout.transaction_operation.details.token.address,
              superTokenAddress: streamPayout.transaction_operation.details.superToken.address,
            });
            const duration = date.difference(streamPayout.startStreamTimeStamp, transactionDetails.executedAt);
            const currentStreamedAmount = bigNumber.wrap(duration * (flowRate / 10 ** 18)).toFixed(6);
            const streamedAmount = bigNumber.add(currentStreamedAmount, streamPayout.streamedAmount).toNumber();

            logger.info(
              `Streamed amount so far for sender ${accountAddress}, receiver ${operation.details.to} and super token ${operation.details.token.address} is ${streamedAmount}`
            );
            await streamPayoutUtilService.updateStreamPayout(
              { isActive: false, currentStreamedAmount: parseFloat(currentStreamedAmount) },
              { id: streamPayout.id }
            );

            // find last row of same recoever , sender , token adress
            await streamPayoutUtilService.createStreamPayout({
              sender,
              receiver: operation.details.to,
              transactionOperationId: operation.id,
              tokenAddress: operation.details.token.address,
              isActive: false,
              streamedAmount: parseFloat(streamedAmount),
              currentStreamedAmount: 0,
            });
          }
        }
        tasks.length > 0 && (await eventService.publishAppEvent(events.GELATO.DELETE, { tasks }));
      }

      await eventService.publishAppEvent(eventName, {
        account: { id: sender, networkId, name: accountInfo.name, accountAddress: accountInfo.accountAddress },
        user: loggedInUser,
        organisation: { id: loggedInUser.organisation.id },
        transaction: transactionDetails,
        notificationType: notifications.NOTIFICATION_TYPES.PUSH,
      });
    };

    const findStreamsBy = async (filters) => {
      const organisationId = filters?.organisationId;
      const fetchedAccounts = await userAccountOrganisationRepository.findAccountsByOrganisationId(organisationId);
      if (!filters.accountIds) {
        filters.accountIds = fetchedAccounts.map((fetchedAccount) => fetchedAccount.accountId);
        if (filters.accountIds.length === 0) {
          return { count: 0, rows: [] };
        }
      }
      const activeStreams = await streamPayoutRepository.findAllStreams({ sender: filters.accountIds, isActive: true });
      const senderIds = [];
      const userIds = [];
      let taskWhereClause = new Map();
      for (const activeStream of activeStreams) {
        senderIds.push(activeStream.sender);
        taskWhereClause.set(`${activeStream.sender}-${activeStream.tokenAddress}`, {
          sender: activeStream.sender,
          tokenAddress: activeStream.tokenAddress,
          isActive: true,
        });
        activeStream?.transaction_operation?.transaction?.createdBy && userIds.push(activeStream.transaction_operation.transaction.createdBy);
        activeStream?.transaction_operation?.transaction?.executedBy && userIds.push(activeStream.transaction_operation.transaction.executedBy);
      }
      taskWhereClause = Array.from(taskWhereClause.values());
      const accountTaskMap = await gelatoService.checkTaskIsRunningOnCoinshift(taskWhereClause);

      const userMap = await userService.getUserMapByUserIds(userIds);
      const orgAccountMap = await organisationAccountService.getAccountMapByAccountIds(senderIds, organisationId);
      const accountMap = new Map();
      for (const [accountId, account] of orgAccountMap) {
        const accountObj = accountMap.get(accountId);
        if (!accountObj) {
          account.accountId = account.id;
          delete account.id;
          account.tokens = [];
          accountMap.set(account.accountId, account);
        }
      }
      for (const activeStream of activeStreams) {
        const {
          startStreamTimeStamp,
          transaction_operation: {
            details: { flowRate, token, superToken, interval, metaInfo: detailsMetaInfo },
            metaInfo,
          },
          sender,
          id: streamPayoutId,
        } = activeStream;
        let { streamedAmount } = activeStream;
        activeStream.transaction_operation.transaction.createdBy &&
          (activeStream.transaction_operation.transaction.createdBy = userMap.get(activeStream.transaction_operation.transaction.createdBy));
        activeStream.transaction_operation.transaction.executedBy &&
          (activeStream.transaction_operation.transaction.executedBy = userMap.get(activeStream.transaction_operation.transaction.executedBy));
        if (organisationId !== activeStream.transaction_operation.transaction.organisationId) {
          delete activeStream?.transaction_operation?.transaction?.createdBy?.name;
          delete activeStream?.transaction_operation?.transaction?.createdBy?.email;

          delete activeStream?.transaction_operation?.transaction?.executedBy?.name;
          delete activeStream?.transaction_operation?.transaction?.executedBy?.email;

          delete activeStream?.transaction_operation?.metaInfo?.name;
          activeStream?.transaction_operation?.metaInfo?.tags && (activeStream.transaction_operation.metaInfo.tags = []);

          // Tarun demands not to show PII data
          if (activeStream?.transaction_operation?.transaction?.feMetaData?.formData?.batches) {
            for (const batch of activeStream.transaction_operation.transaction.feMetaData.formData.batches) {
              if (batch?.receivers) {
                for (const receiver of batch.receivers) {
                  receiver?.name && (receiver.name = '');
                  receiver?.tags && (receiver.tags = []);
                  delete receiver?.prevState;
                }
              }
            }
          }
        }
        streamedAmount = transactionUtilService.calculateStreamedAmount({ startStreamTimeStamp, streamedAmount, token, flowRate });
        const streamObj = {
          id: streamPayoutId,
          sender,
          receiver: activeStream.receiver,
          transaction: activeStream.transaction_operation.transaction,
          startDate: startStreamTimeStamp,
          token,
          superToken,
          streamedAmount,
          flowRate,
          interval,
          metaInfo: metaInfo ?? detailsMetaInfo,
        };
        const accountObj = accountMap.get(sender);
        if (!accountObj?.streams) {
          accountObj.streams = [streamObj];
        } else {
          accountObj.streams.push(streamObj);
        }
        if (!accountTaskMap.has(`${sender}-${token.address}`)) {
          accountTaskMap.set(`${sender}#${token.address}`, { token, hasTopUp: false });
        }
      }
      for (const [uniqueKey, tokenObj] of accountTaskMap) {
        const sender = uniqueKey.split('#')[0];
        if (accountMap.has(sender)) {
          const accountObj = accountMap.get(sender);
          accountObj.tokens.push(tokenObj);
        }
      }
      const finalResponse = Array.from(accountMap.values());
      return { count: finalResponse.length, rows: finalResponse };
    };

    const prepareAccountMap = async (senderIds) => {
      const accounts = await accountService.findAccountByAccountIds(senderIds);

      const accountMap = new Map();
      for (let account of accounts) {
        account = account.get({ plain: true });
        account.accountId = account.id;
        delete account.id;
        account.tokens = [];
        accountMap.set(account.accountId, account);
      }
      return accountMap;
    };

    const prepareAccountGelatoTaskMap = async (payoutStreamList) => {
      const taskWhereClause = uniqBy(
        payoutStreamList.map(({ sender, tokenAddress }) => ({ sender, tokenAddress, isActive: true })),
        ({ sender, tokenAddress }) => `${sender}-${tokenAddress}`
      );

      return gelatoService.checkTaskIsRunningOnCoinshift(taskWhereClause);
    };

    const prepareAccountObjWithStreams = (accountObj, payoutStream, userMap) => {
      const {
        startStreamTimeStamp,
        transaction_operation: {
          details: { flowRate, token, superToken, interval, metaInfo: detailsMetaInfo },
          metaInfo,
        },
        sender,
        id: streamPayoutId,
      } = payoutStream;
      let { streamedAmount } = payoutStream;
      payoutStream.transaction_operation.transaction.createdBy &&
        (payoutStream.transaction_operation.transaction.createdBy = userMap.get(payoutStream.transaction_operation.transaction.createdBy));
      payoutStream.transaction_operation.transaction.executedBy &&
        (payoutStream.transaction_operation.transaction.executedBy = userMap.get(payoutStream.transaction_operation.transaction.executedBy));

      if (startStreamTimeStamp != null) {
        // otherwise the stream is closed and streamedAmount already calculated.
        streamedAmount = transactionUtilService.calculateStreamedAmount({ startStreamTimeStamp, streamedAmount, token, flowRate });
      }
      const streamObj = {
        id: streamPayoutId,
        sender,
        receiver: payoutStream.receiver,
        transaction: payoutStream.transaction_operation.transaction,
        startDate: startStreamTimeStamp,
        token,
        superToken,
        streamedAmount,
        flowRate,
        interval,
        metaInfo: metaInfo ?? detailsMetaInfo,
        status: payoutStream.status,
      };

      if (!accountObj?.streams) {
        accountObj.streams = [streamObj];
      } else {
        accountObj.streams.push(streamObj);
      }
    };

    const findStreamsByAccounts = async () => {
      const accountList = await accountRepository.findAllBy(['id'], { isActive: true, accountAddress: { [Op.ne]: null } });
      const accountIds = accountList.map((fetchedAccount) => fetchedAccount.id);
      if (accountIds.length === 0) {
        return { count: 0, rows: [] };
      }
      const [activeStreams, closedStreams] = await Promise.all([
        streamPayoutRepository.findAllStreams({ sender: accountIds, isActive: true }),
        streamPayoutRepository.findAllStreams({
          sender: accountIds,
          isActive: false,
          startStreamTimeStamp: null,
        }),
      ]);

      activeStreams.forEach((stream) => {
        stream.status = 'active';
      });
      closedStreams.forEach((stream) => {
        stream.status = 'closed';
      });

      const payoutStreams = [...activeStreams, ...closedStreams];

      const userIds = uniq([
        ...payoutStreams.map((stream) => stream.transaction_operation.transaction.createdBy).filter((id) => id),
        ...payoutStreams.map((stream) => stream.transaction_operation.transaction.executedBy).filter((id) => id),
      ]);

      const [accountTaskMap, userMap, accountMap] = await Promise.all([
        prepareAccountGelatoTaskMap(payoutStreams),
        userService.getUserMapByUserIds(userIds),
        prepareAccountMap(accountIds),
      ]);

      for (const payoutStream of payoutStreams) {
        const { sender } = payoutStream;
        const accountObj = accountMap.get(sender);
        prepareAccountObjWithStreams(accountObj, payoutStream, userMap);

        const { token } = payoutStream.transaction_operation.details;
        if (!accountTaskMap.has(`${sender}-${token.address}`)) {
          accountTaskMap.set(`${sender}#${token.address}`, { token, hasTopUp: false });
        }
      }

      for (const [uniqueKey, tokenObj] of accountTaskMap) {
        const sender = uniqueKey.split('#')[0];
        if (accountMap.has(sender)) {
          const accountObj = accountMap.get(sender);
          accountObj.tokens.push(tokenObj);
        }
      }
      const finalResponse = Array.from(accountMap.values());
      return { count: finalResponse.length, rows: finalResponse };
    };

    return {
      createStreamPayouts,
      findStreamsBy,
      findStreamsByAccounts,
      streamPayoutValidation,
      validateStream,
      checkStreamExistence,
    };
  }
);
