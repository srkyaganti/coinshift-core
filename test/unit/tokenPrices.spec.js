const { expect } = require('chai');
const { services } = require('../factory');

describe('Token Prices', () => {
  it('Get Token Price', async () => {
    const tokenPricesService = services('tokenPricesService');
    const result = await tokenPricesService.getPrices();
    expect(result).to.be.an('array');
  });
});
