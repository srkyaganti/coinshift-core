const { services, logger } = require('../../../factory');

describe('GnosisApiServiceTransactions', () => {
  it('Get all transactions', async () => {
    const gnosisService = services('gnosisApiTransactionsService');
    const input = {
      requests: [
        { safeAddress: `0x09810949474351aAFC16e3211bC5276B07316b0e`, networkId: 137 },
        { safeAddress: `0xb1382E68a0bA1e5F1a4ADc2E1b38e384b341C698`, networkId: 137 },
      ],
    };
    const result = await gnosisService.getAllTransactions(input);

    logger.info(result);
  });
});
