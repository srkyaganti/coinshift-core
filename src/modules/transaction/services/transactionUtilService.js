const { define } = require('src/containerHelper');

module.exports = define(
  'transactionUtilService',
  ({
    transactionRepository,
    gnosisService,
    CustomError,
    logger,
    web3,
    utils,
    constants: { RUNTIME_ERROR, TRANSACTION, networkTypes, ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS, ZERO_ADDRESS },
    networkTokenService,
    config,
    transactionHashLogRepository,
  }) => {
    const decorateTransferOperations = async ({ networkId, operations }) => {
      const tokenAddresses = Array.from(new Set(operations.map(({ tokenAddress }) => tokenAddress)));

      const nonNativeTokenAddress = tokenAddresses.filter((e) => e !== ZERO_ADDRESS);

      const tokens = await networkTokenService.findAllByFilters({ networkType: networkTypes.EVM, networkId, address: nonNativeTokenAddress });
      const supportedTokens = Object.fromEntries(tokens.map((token) => [token.address, token]));
      if (tokens.length < nonNativeTokenAddress.length) {
        const unsupportedTokens = tokenAddresses.filter((tokenAddress) => Object.prototype.hasOwnProperty.call(supportedTokens, tokenAddress));
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${unsupportedTokens.join(', ')} tokens are not supported`);
      }
      return operations.map(({ type, to, amount, tokenAddress, metaInfo }) => ({
        type,
        to,
        amount,
        token: { address: tokenAddress, decimal: supportedTokens[tokenAddress]?.decimal ?? 18 }, // 18 for native token
        networkId,
        metaInfo,
      }));
    };

    const decorateOwnerManagementOperations = async ({ operations }) => {
      if (operations.length === 0) {
        return [];
      }
      if (operations.length > 1) {
        throw new CustomError(
          RUNTIME_ERROR.code,
          RUNTIME_ERROR.status,
          `Only one of ${ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS.join(', ')} can be done at a time`
        );
      }
      return operations;
    };

    const decorateOperations = async ({ networkId, operations }) => {
      operations = Array.isArray(operations) ? operations : [operations];
      const transferOperations = await decorateTransferOperations({
        networkId,
        operations: operations.filter(({ type }) => [TRANSACTION.OPERATIONS.ERC20_OUTGOING].includes(type)),
      });
      const ownerManagementOperations = await decorateOwnerManagementOperations({
        networkId,
        operations: operations.filter(({ type }) => ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS.includes(type)),
      });
      const result = [...transferOperations, ...ownerManagementOperations];
      if (result.length < operations.length) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `unsupported operations are added to the transaction`);
      }
      return result;
    };

    const getTransactionNonce = async ({ account, networkId }) => {
      const { id, accountAddress } = account;
      const count = await transactionRepository.findNonSubmittedTransactionByAccountId(id);
      const nonce = await gnosisService.getTransactionNonce({ safeAddress: accountAddress, networkId });
      return count + nonce;
    };

    const getAllTransactionHash = async (transactionHashes, accountId) => {
      const createdTransactionHashes = await transactionRepository.findAllBy(['transactionHash'], { transactionHash: transactionHashes, accountId });
      return createdTransactionHashes.map((e) => e.get({ plan: true }).transactionHash);
      // const createdTransactionLogsHashes = await transactionHashLogRepository.findAllBy(['transactionHash'], { transactionHash: transactionHashes });
      // for (const transactionHash of createdTransactionLogsHashes) {
      //   transactionhashList.push(transactionHash.get({ plain: true })?.transactionHash);
      // }
    };

    const getIncomingAndOutgoingTransactions = async (accountIds, startDate, endDate) =>
      transactionRepository.findAllIncomingOutgoingTransactions(accountIds, startDate, endDate);

    const transactionSignatureVerification = async ({ signature, originalSignature, signingData, walletAddress, action, signingType }) => {
      const eipSafeTransactionHash = signingData?.eip712SigningStrategy?.[action]?.data;
      const safeTransactionHash = signingData?.defaultSigningStrategy?.[action]?.data;
      let finalSignature = originalSignature;
      try {
        let address = '';
        // for simple signin strategy
        if (signingType === 'simpleSign') {
          signature = utils.addPaddingToSignature(signature);
          safeTransactionHash && (address = web3.verify(safeTransactionHash, originalSignature));
          logger.info(
            `Signature verification recover for safeTransactionHash :: ${safeTransactionHash}  address :: ${address} and current user wallet address :: ${walletAddress}`
          );
        } else {
          address = web3.eipVerify(originalSignature, eipSafeTransactionHash);
          logger.info(
            `Signature verification recover for eipsafeTransactionHash :: ${eipSafeTransactionHash}  address :: ${address} and current user wallet address :: ${walletAddress}`
          );
        }
        if (address.toLowerCase() !== walletAddress.toLowerCase()) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Signature verification failed');
        }
        if (signingType === 'simpleSign' && address.toLowerCase() === walletAddress.toLowerCase()) {
          finalSignature = signature;
        }
      } catch (error) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Signature verification failed');
      }
      // return signature;
      return finalSignature;
    };

    const calculateTransactionFee = async (networkId, transactionHash) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      switch (networkId) {
        case 56: {
          const { gasPrice } = await web3RpcInstance.eth.getTransaction(transactionHash);
          const { gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const transactionFee = (gasPrice * gasUsed) / 10 ** 18;
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFee}`);
          return transactionFee;
        }
        case 42161: {
          const { effectiveGasPrice, gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const transactionFee = (effectiveGasPrice * gasUsed) / 10 ** 18;
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFee}`);
          return transactionFee;
        }
        case 10: {
          const transactionResponse = await web3RpcInstance.eth.getTransaction(transactionHash);
          const transactionReceiptResponse = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const { gasPrice } = transactionResponse;
          const { l1FeeScalar, l1GasPrice, l1GasUsed, gasUsed } = transactionReceiptResponse;
          const transactionFee = ((gasPrice / 10 ** 18) ** gasUsed + parseInt(l1GasPrice, 16) * parseInt(l1GasUsed, 16) * l1FeeScalar) / 10 ** 18;
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFee}`);
          return transactionFee;
        }
        default: {
          const { effectiveGasPrice, gasUsed } = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
          const gasPrice = parseInt(effectiveGasPrice, 10);
          const gasUsedBn = web3.web3.utils.toBN(gasUsed);
          const gasPriceBn = web3.web3.utils.toBN(gasPrice);
          const transactionFees = web3.web3.utils.fromWei(gasUsedBn.mul(gasPriceBn), 'ether');
          const transactionFeesNumber = parseFloat(transactionFees);
          logger.info(`Transaction Fee for transactionHash :: ${transactionHash} is ${transactionFeesNumber}`);
          return transactionFeesNumber;
        }
      }
    };

    return {
      decorateOperations,
      getTransactionNonce,
      getAllTransactionHash,
      getIncomingAndOutgoingTransactions,
      transactionSignatureVerification,
      calculateTransactionFee,
    };
  }
);
