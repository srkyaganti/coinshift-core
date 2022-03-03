const { expect } = require('chai');
const { services, logger } = require('../factory');

describe('Organisation Slug', () => {
  it('Special Characters', async () => {
    const organisationService = services('organisationService');
    const organisationName = 'Coinshift *@|||';
    const slug = organisationService.createOrganisationSlug(organisationName);
    logger.info(`Slug is ${slug}`);
  });

  it('Special Characters with numbers', async () => {
    const organisationService = services('organisationService');
    const organisationName = 'Coinshift Inc Pvt Ltd @@123';
    const slug = organisationService.createOrganisationSlug(organisationName);
    logger.info(`Slug is ${slug}`);
  });
});
