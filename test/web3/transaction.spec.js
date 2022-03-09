const { services, logger } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const gnosisService = services('gnosisService');
    const [threshold, networkId, ownerAddresses] = ['1', '4', ['0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f']];
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);
  });

  it('Create transfer callData', async () => {
    const gnosisService = services('gnosisService');
    const data = {
      operations: {
        type: 'TRANSFER',
        to: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9',
        transferAmount: 100,
        token: { address: '0xc3dbf84abb494ce5199d5d4d815b10ec29529ff8' },
      },
      networkId: 4,
      owner: ['0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f'],
      safeAddress: '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324',
    };
    const callData = await gnosisService.encodeExecTransactionCallData(data);
    console.log(callData);
  });
});
