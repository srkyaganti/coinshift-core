const { expect } = require('chai');
const { services, logger } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const gnosisService = services('gnosisService');
    const [threshold, networkId, ownerAddresses] = ['1', '4', ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324']];
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);
    expect(callData.networkId).to.eq(parseInt(networkId, 10));
  });
});
