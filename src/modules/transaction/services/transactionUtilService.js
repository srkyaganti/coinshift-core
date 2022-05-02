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
      return operations.map(({ type, to, amount, tokenAddress, groupId }) => ({
        type,
        to,
        amount,
        token: { address: tokenAddress, decimal: supportedTokens[tokenAddress]?.decimal ?? 18 }, // 18 for native token
        groupId,
        networkId,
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

    const getAllTransactionHash = async (transactionHashes) => {
      const transactionhashList = [];
      const createdTransactionHashes = await transactionRepository.findAllBy(['transactionHash'], { transactionHash: transactionHashes });
      for (const transactionHash of createdTransactionHashes) {
        transactionhashList.push(transactionHash.get({ plain: true }));
      }
      return transactionhashList;
    };

    const getIncomingAndOutgoingTransactions = async (accountIds, startDate, endDate) =>
      transactionRepository.findAllIncomingOutgoingTransactions(accountIds, startDate, endDate);

    const transactionSignatureVerification = async ({ signature, originalSignature, signingData, walletAddress, action }) => {
      const eipSafeTransactionHash = signingData?.eip712SigningStrategy?.[action]?.data;
      const safeTransactionHash = signingData?.defaultSigningStrategy?.[action]?.data;
      let finalSignature = originalSignature;
      try {
        let [address, eipAaddress] = ['', ''];
        // for simple signin strategy
        signature = utils.addPaddingToSignature(signature);
        safeTransactionHash && (address = web3.verify(safeTransactionHash, originalSignature));
        eipSafeTransactionHash?.length && (eipAaddress = web3.eipVerify(originalSignature, eipSafeTransactionHash));
        logger.info(
          `Signature verification recover for safeTransactionHash :: ${safeTransactionHash}  address :: ${address} and eipAaddress :: ${eipAaddress}  current user wallet address :: ${walletAddress}`
        );
        if (![eipAaddress.toLowerCase(), address.toLowerCase()].includes(walletAddress.toLowerCase())) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Signature verification failed');
        }
        if (address.toLowerCase() === walletAddress.toLowerCase()) {
          finalSignature = signature;
        }
      } catch (error) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Signature verification failed');
      }
      // return signature;
      return finalSignature;
    };

    return {
      decorateOperations,
      getTransactionNonce,
      getAllTransactionHash,
      getIncomingAndOutgoingTransactions,
      transactionSignatureVerification,
    };
  }
);
