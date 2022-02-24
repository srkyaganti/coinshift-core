const { define } = require('src/containerHelper');

module.exports = define('organisationService', ({ organisationRepository, CustomError, constants, logger }) => {
  const createOrganization = async (data) => {
    const { name } = data;
    let organisation = await organisationRepository.findBy(['id'], { name });
    if (organisation) {
      logger.info(`Organization exist for given ${name} :: ${JSON.stringify(organisation)}`);
      throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'Organization already created');
    }
    const organisationObj = { isActive: true, ...data };
    organisation = await organisationRepository.create(organisationObj);
    return organisation;
  };

  const findOrganizationByOrganizationId = async (organisationId) =>
    organisationRepository.findBy(['id', 'name', 'logo', 'type'], { id: organisationId, isActive: true });

  const bulkCreateOrganization = async (organisations) => organisationRepository.bulkCreate(organisations);

  const checkOrgExistence = async (companyName) => {
    const org = await organisationRepository.findBy(['id'], { name: companyName });
    return !!org;
  };

  const findAllOrgByName = async (companyNames) => organisationRepository.findAllBy(['id', 'name'], { name: companyNames });

  return {
    bulkCreateOrganization,
    createOrganization,
    findOrganizationByOrganizationId,
    checkOrgExistence,
    findAllOrgByName,
  };
});
