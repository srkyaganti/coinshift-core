/**
 * to map a single transactionOperation -> erc20TransactionOperation
 * @param transactionOperation
 * @returns erc20TransactionOperation
 */
const erc20TransactionMapper = (transactionOperation) => {
  const response = {
    transactionOperationId: transactionOperation.id,
    transactionId: transactionOperation.transactionId,
    type: transactionOperation.type,
    to: transactionOperation.details.to,
    from: transactionOperation.details.from,

    // amount
    amount: transactionOperation.amount,
    fiatBalance: transactionOperation.fiatBalance,
    fiatConversion: transactionOperation.fiatConversion,

    // token
    tokenAddress: transactionOperation.token.address,
    tokenSymbol: transactionOperation.token.symbol,
    logoURL: transactionOperation.token.logoURL,
  };

  return response;
};

/**
 * supports mapping of an array of transactionOperations -> erc20TransactionOperation
 * @param transactionOperations
 * @returns List<erc20TransactionOperation>
 */
const erc20TransactionMultiMapper = (transactionOperations) =>
  transactionOperations.map((transactionOperation) => erc20TransactionMapper(transactionOperation));

module.exports = {
  erc20TransactionMapper,
  erc20TransactionMultiMapper,
};
