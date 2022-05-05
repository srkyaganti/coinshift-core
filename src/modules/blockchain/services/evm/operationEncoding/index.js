const { define } = require('src/containerHelper');

module.exports = define(
  'evmOperationEncodingService',
  ({
    emvOperationEncodingTokenTransfer,
    emvOperationEncodingGnosisAddOwnerWithThreshold,
    emvOperationEncodingGnosisRemoveOwner,
    emvOperationEncodingReplaceOwner,
    emvOperationEncodingGnosisChangeThreshold,
    multiSendService,
  }) => {
    const encodeFactory = async (operation, networkId, safeAddress) => {
      switch (operation.type) {
        case 'ERC20_OUTGOING': {
          return emvOperationEncodingTokenTransfer.encode(operation, networkId, safeAddress);
        }
        case 'ADD_OWNER':
        case 'ADD_OWNER_WITH_THRESHOLD': {
          return emvOperationEncodingGnosisAddOwnerWithThreshold.encode(operation, networkId, safeAddress);
        }
        case 'REMOVE_OWNER': {
          return emvOperationEncodingGnosisRemoveOwner.encode(operation, networkId, safeAddress);
        }
        case 'REPLACE_OWNER': {
          return emvOperationEncodingReplaceOwner.encode(operation, networkId, safeAddress);
        }
        case 'CHANGE_THRESHOLD': {
          return emvOperationEncodingGnosisChangeThreshold.encode(operation, networkId, safeAddress);
        }
        default:
          throw new Error(`Unsupported operation type: ${operation.type} with payload: ${JSON.stringify(operation)}`);
      }
    };

    const encode = async ({ operations, networkId, safeAddress }) => {
      operations = Array.isArray(operations) ? operations : [operations];
      const encodedOperations = (await Promise.all(operations.map((operation) => encodeFactory(operation, networkId, safeAddress)))).flat();
      return multiSendService.encodeMultiSendCallData({ operations: encodedOperations, networkId });
    };

    return { encode };
  }
);
