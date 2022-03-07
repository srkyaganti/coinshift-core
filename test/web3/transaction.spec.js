const { services, logger } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const gnosisService = services('gnosisService');
    const [threshold, networkId, ownerAddresses] = ['1', '4', ['0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f']];
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);
  });
});
