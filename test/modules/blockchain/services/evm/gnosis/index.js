const { services, logger } = require('test/factory');

describe('GnosisService', () => {
  // all addresses are for rinkeby network

  it('encodeTransactionActionsSignatureData ', async () => {
    const gnosisService = services('gnosisService');

    const networkId = 4;
    const safeAddress = ''; // TODO: fill this :: Vikram

    const operations = [
      {
        type: 'TRANSFER',
        to: '0x9900648Ef2F74B058eD9e6AbD63C67C750eE7524',
        transferAmount: 1,
        token: {
          address: '', // TODO: add token address :: Vikram
          decimals: 0, // TODO: fill this, required to multiply transferAmount :: Vikram
        },
      },
    ];

    const result = await gnosisService.encodeTransactionActionsSignatureData({ safeAddress, networkId, operations });

    // TODO: verify metadata,

    // TODO:
    // 1. have a safe with 2 owner
    // 2. sign the result.defaultSigningStrategy.defaultAction from owner1 -- meaning approving the txn and creating the signature
    // 3. call the tnx user action with the signature
    // 4. in the get txn details API, if threshold exceeds, call gnosisService.encodeExecTransactionCallData and save it
    // 5. owner2 should execute the txn (signTransaction & sendSignedTransaction) with encodeExecTransactionCallData response
    // 6. send the txn hash to backend
    // 7. log the response from backend transaction receipt
    // 8. verify if the transfer is made on etherscan/via logs

    logger.info(result);
  });
});
