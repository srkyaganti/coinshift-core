const { mergeLeft } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('organisationService', ({ organisationRepository, CustomError, constants, logger, utils }) => {
  const createOrganization = async (data) => {
    const { name: organisationName } = data;
    const [organizationSlug, retry] = [`${utils.createSlug(organisationName)}-${utils.randomNumber()}`, 5];
    let organisation = await organisationRepository.findBy(['id'], { slug: organizationSlug });
    if (!organisation) {
      const organisationObj = { isActive: true, ...data, slug: organizationSlug };
      organisation = await organisationRepository.create(organisationObj);
      return organisation;
    }
    while (retry > 0) {
      organisation = await organisationRepository.findBy(['id'], { slug: organizationSlug });
      if (!organisation) {
        const organisationObj = { isActive: true, ...data, slug: organizationSlug };
        organisation = await organisationRepository.create(organisationObj);
        return organisation;
      }
    }
    logger.info(`Organization exist for given slug ${organizationSlug} :: ${JSON.stringify(organisation)}`);
    throw new CustomError(constants.RUNTIME_ERROR.code, constants.RUNTIME_ERROR.status, 'Organization already created');
  };

  const findOrganizationByOrganizationId = async (organisationId) =>
    organisationRepository.findBy(['id', 'name', 'logo', 'type', 'slug'], { id: organisationId, isActive: true });

  const bulkCreateOrganization = async (organisations) => organisationRepository.bulkCreate(organisations);

  const findAllOrgByName = async (companyNames) => organisationRepository.findAllBy(['id', 'name', 'slug'], { name: companyNames });

  const findOrgBySlug = async (slug) => organisationRepository.findBy(['id', 'name', 'slug'], { slug });

  const updateOrganisation = ({ organisationId, body }) => organisationRepository.update(body, organisationId);

  return {
    bulkCreateOrganization,
    createOrganization,
    findOrganizationByOrganizationId,
    findAllOrgByName,
    findOrgBySlug,
    updateOrganisation,
  };
});
