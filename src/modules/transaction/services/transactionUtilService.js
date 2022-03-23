const { define } = require('src/containerHelper');

module.exports = define(
  'transactionUtilService',
  ({ transactionRepository, gnosisService, CustomError, constants: { RUNTIME_ERROR, TRANSACTION, networkTypes }, networkTokenService }) => {
    const eligibleOwnerManagementOperations = [
      TRANSACTION.OPERATIONS.ADD_OWNER,
      TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
      TRANSACTION.OPERATIONS.REMOVE_OWNER,
      TRANSACTION.OPERATIONS.REPLACE_OWNER,
      TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
    ];

    const decorateTransferOperations = async ({ networkId, operations }) => {
      if (operations.length === 0) {
        return [];
      }
      const tokenAddresses = operations.map(({ tokenAddress }) => tokenAddress);
      // TODO: validate if tokens exist in our database;
      const tokens = await networkTokenService.findAllByFilters({ networkType: networkTypes.EVM, networkId, address: tokenAddresses });
      const supportedTokens = Object.fromEntries(tokens.map((token) => [token.address, token]));

      if (tokens.length < tokenAddresses.length) {
        const unsupportedTokens = tokenAddresses.filter((tokenAddress) => Object.prototype.hasOwnProperty.call(supportedTokens, tokenAddress));
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${unsupportedTokens.join(', ')} tokens are not supported`);
      }
      return operations.map(({ type, to, amount, tokenAddress, groupId }) => ({
        type,
        to,
        amount,
        token: { address: tokenAddress, decimal: supportedTokens[tokenAddress].decimal },
        groupId,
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
          `Only one of ${eligibleOwnerManagementOperations.join(', ')} can be done at a time`
        );
      }
      return operations;
    };

    const decorateOperations = async ({ networkId, operations }) => {
      operations = Array.isArray(operations) ? operations : [operations];
      const transferOperations = await decorateTransferOperations({
        networkId,
        operations: operations.filter(({ type }) => type === TRANSACTION.OPERATIONS.TRANSFER),
      });
      const ownerManagementOperations = await decorateOwnerManagementOperations({
        networkId,
        operations: operations.filter(({ type }) => eligibleOwnerManagementOperations.includes(type)),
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

    return {
      decorateOperations,
      getTransactionNonce,
    };
  }
);
