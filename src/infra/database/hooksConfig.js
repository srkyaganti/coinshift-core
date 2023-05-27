module.exports = ({
  constants: {
    events: {
      DATABASE_EVENTS: { HOOKS },
    },
  },
  erc20TransactionService,
}) => {
  const transaction = {
    [HOOKS.AFTER_CREATE]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_DESTROY]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_UPDATE]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_SAVE]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_UPSERT]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_BULK_CREATE]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_BULK_DESTROY]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
    [HOOKS.AFTER_BULK_UPDATE]: {
      enabled: true,
      callbacks: [erc20TransactionService.generateErc20TransactionFromTransaction],
    },
  };

  return {
    transaction,
  };
};
