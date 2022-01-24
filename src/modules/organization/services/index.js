const { define } = require('src/containerHelper');

module.exports = define(
  'organizationService',
  ({ organizationRepository, CustomError, constants, logger }) => {
    const createOrganization = async (data) => {
      const { name } = data;
      let organization = await organizationRepository.findBy(['id'], { name });
      if (organization) {
        logger.info(
          `Organization exist for given ${name} :: ${JSON.stringify(
            organization
          )}`
        );
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'Organization already created'
        );
      }
      const organizationObj = {
        isActive: true,
        ...data,
      };
      organization = await organizationRepository.create(organizationObj);
      return organization;
    };

    const findOrganizationByOrganizationId = async (organizationId) =>
      organizationRepository.findBy(['name', 'logo', 'type'], {
        id: organizationId,
        isActive: true,
      });

    const bulkCreateOrganization = async (organizations) =>
      organizationRepository.bulkCreate(organizations);

    const checkOrgExistence = async (companyName) => {
      const org = await organizationRepository.findBy(['id'], {
        name: companyName,
      });
      return !!org;
    };

    const findAllOrgByName = async (companyNames) =>
      organizationRepository.findAllBy(['id', 'name'], {
        name: companyNames,
      });

    return {
      bulkCreateOrganization,
      createOrganization,
      findOrganizationByOrganizationId,
      checkOrgExistence,
      findAllOrgByName,
    };
  }
);
