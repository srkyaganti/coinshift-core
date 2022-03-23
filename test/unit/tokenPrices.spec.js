const { expect } = require('chai');
const { services } = require('../factory');

describe('Token Prices', () => {
  it('Get Token Price', async () => {
    const tokenPricesService = services('tokenPricesService');
    const result = await tokenPricesService.getPrices();
    expect(result).to.be.an('array');
  });

  it('Get users by accountId organisationId', async () => {
    const userAccountOrgUtilService = services('userAccountOrgUtilService');
    const result = await userAccountOrgUtilService.getUsersByOrgIdAccountId({
      accountId: '8810e7aa-0c18-48aa-87ee-e736c78aaff7',
      organisationId: '97e3b8a7-ac53-4ba9-8134-b7548cc7976e',
    });
    console.log(result);
  });

  it('Create or find users by accountId organisationId', async () => {
    const userOrganisationService = services('userOrganisationService');
    const result = await userOrganisationService.findOrCreateUserOrganisation({
      userId: '8810e7aa-0c18-48aa-87ee-e736c78aaff7',
      organisationId: '97e3b8a7-ac53-4ba9-8134-b7548cc7976e',
    });
    console.log(result);
  });
});
