const { define } = require('src/containerHelper');

module.exports = define('evmOperationEncodingService', ({ emvOperationEncodingTokenTransfer, multiSendService }) => {
  const encodeFactory = async (operation) => {
    switch (operation.type) {
      case 'TRANSFER':
        return emvOperationEncodingTokenTransfer.encode({ operations: operation });
      default:
        throw new Error(`Unsupported operation type: ${operation.type} with payload: ${JSON.stringify(operation)}`);
    }
  };

  const encode = async ({ operations, networkId }) => {
    if (Array.isArray(operations)) {
      const encodedOperations = operations.map(encodeFactory);
      return multiSendService.encodeMultiSendCallData({ operations: encodedOperations, networkId });
    }
    return encodeFactory(operations);
  };

  return { encode };
});
