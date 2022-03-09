const { define } = require('src/containerHelper');

module.exports = define('evmOperationEncodingService', ({ emvOperationEncodingTokenTransfer, multiSendService }) => {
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
    const encodedOperations = (
      await Promise.all((Array.isArray(operations) ? operations : [operations]).map(async (operation) => encodeFactory(operation)))
    ).flat();
    return multiSendService.encodeMultiSendCallData({ operations: encodedOperations, networkId });
  };

  return { encode };
});
