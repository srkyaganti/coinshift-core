const { define } = require('src/containerHelper');

module.exports = define(
  'evmOperationEncodingService',
  ({
    erc20Transfer,
    streaming,
    emvOperationEncodingGnosisAddOwnerWithThreshold,
    emvOperationEncodingGnosisRemoveOwner,
    emvOperationEncodingReplaceOwner,
    emvOperationEncodingGnosisChangeThreshold,
    evmOperationEncodingWalletConnectPersonalSign,
    evmOperationEncodingWalletConnectEthSend,
    multiSendService,
    gnosisAssets,
    constants: { TRANSACTION },
  }) => {
    const encodeFactory = async ({ operation, networkId, safeAddress }) => {
      switch (operation.type) {
        case 'ERC20_OUTGOING': {
          return erc20Transfer.encode(operation, networkId, safeAddress);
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
        case 'PERSONAL_SIGN': {
          return evmOperationEncodingWalletConnectPersonalSign.encode(operation, networkId, safeAddress);
        }
        case 'ETH_SEND_TRANSACTION': {
          return evmOperationEncodingWalletConnectEthSend.encode(operation);
        }
        default:
          throw new Error(`Unsupported operation type: ${operation.type} with payload: ${JSON.stringify(operation)}`);
      }
    };

    const encode = async ({ operations, networkId, safeAddress, transactionType }) => {
      operations = Array.isArray(operations) ? operations : [operations];
      let encodedOperations;
      if (transactionType === TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT) {
        // for reducing gas fee and operations when having multiple batches and multiple receiver.
        encodedOperations = await streaming.encode({ operation: operations, networkId, safeAddress });
      } else {
        encodedOperations = (await Promise.all(operations.map((operation) => encodeFactory({ operation, networkId, safeAddress })))).flat(2);
      }

      if (encodedOperations.length > 1) {
        return {
          to: gnosisAssets.latest.multiSend.networkAddresses[networkId.toString()],
          value: 0,
          operation: 1,
          data: multiSendService.encodeMultiSendCallData({ operations: encodedOperations, networkId }),
          from: operations[0].from,
        };
      }
      return encodedOperations[0];
    };

    return { encode };
  }
);
