const { define } = require('src/containerHelper');

module.exports = define('evmOperationEncodingService', ({ emvOperationEncodingTokenTransfer, multiSendService, logger }) => {
  const encodeFactory = async (operation) => {
    switch (operation.type) {
      case 'TRANSFER': {
        return emvOperationEncodingTokenTransfer.encode(operation);
      }
      default:
        throw new Error(`Unsupported operation type: ${operation.type} with payload: ${JSON.stringify(operation)}`);
    }
  };

  const encode = async ({ operations, networkId }) => {
    operations = Array.isArray(operations) ? operations : [operations];
    const encodedOperations = (await Promise.all(operations.map((operation) => encodeFactory(operation)))).flat();
    return multiSendService.encodeMultiSendCallData({ operations: encodedOperations, networkId });
  };

  return { encode };
});
