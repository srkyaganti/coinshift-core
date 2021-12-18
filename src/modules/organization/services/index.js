const { define } = require("../../../containerHelper");

module.exports = define("organizationService", ({ organizationRepository, CustomError, constants, logger }) => {
  const createOrganization = async (data) => {
    let { name } = data
    let organization = await organizationRepository.findBy(['id'], { name })
    if(organization) {
      logger.info(`Organization exist for given ${name} :: ${JSON.stringify(organization)}`)
      throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'Organization already created')
    }
    let organizationObj = {
      isActive: 1,
      ...data
    }
    organization = await organizationRepository.create(organizationObj)
    return organization
  };

  const findOrganizationByOrganizationId = async (organizationId) => {
    const organization = await organizationRepository.findBy(['name', 'logo', 'type'], { id: organizationId, isActive: 1 })
    return organization
  };

  const bulkCreateOrganization = async (organizations) => {
    try {
      const organization = await organizationRepository.bulkCreate(organizations)
      return organization        
    } catch (error) {
      throw error
    }
  };

  return {
    bulkCreateOrganization,
    createOrganization,
    findOrganizationByOrganizationId
  };
});
