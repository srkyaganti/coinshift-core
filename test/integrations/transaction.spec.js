const { expect } = require('chai');
const { services, logger } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const gnosisService = services('gnosisService');
    // the length of ownerAddresses should be greater than threshold
    const [threshold, networkId, ownerAddresses] = ['1', '4', ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324']];
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);
    expect(callData.networkId).to.eq(parseInt(networkId, 10));
  });

  it('Create Safe Call data with threshold more than owneraddresses', async () => {
    const gnosisService = services('gnosisService');
    // the length of ownerAddresses should be greater than threshold
    const [threshold, networkId, ownerAddresses] = ['2', '4', ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324']];
    try {
      await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    } catch (error) {
      expect(error.message).to.eq('Returned error: execution reverted');
    }
  });

  it('Create Safe Call data with threshold less than owneraddresses', async () => {
    const gnosisService = services('gnosisService');
    // the length of ownerAddresses should be greater than threshold
    const [threshold, networkId, ownerAddresses] = [
      '1',
      '4',
      ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324', '0xB55835B2BCd5B1DeeDd86861594A8b62765Ff809'],
    ];
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);
    expect(callData.networkId).to.eq(parseInt(networkId, 10));
  });
});
