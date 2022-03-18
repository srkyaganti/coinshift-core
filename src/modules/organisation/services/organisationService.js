const { define } = require('src/containerHelper');

module.exports = define('organisationService', ({ organisationRepository, CustomError, constants: { RUNTIME_ERROR }, logger, utils }) => {
  const createOrganisationSlug = (organisationName) => {
    organisationName = organisationName.replace(/[^a-zA-Z0-9 ]/g, '');
    return `${utils.createSlug(organisationName)}-${utils.randomNumber()}`;
  };

  const _isOrganisationSlugExist = async ({ organisationName }) => {
    let retry = 5;
    while (retry > 0) {
      const organisationSlug = createOrganisationSlug(organisationName);
      const organisation = await organisationRepository.findBy(['id'], { slug: organisationSlug });
      if (!organisation) {
        return { exist: false, slug: organisationSlug };
      }
      retry--;
    }
    // define handler for this
    return { exist: true, slug: '' };
  };

  const createOrganization = async (data) => {
    const { name: organisationName } = data;
    const { exist: isOrganizationSlugExist, slug: organisationSlug } = await _isOrganisationSlugExist({ organisationName });
    if (!isOrganizationSlugExist) {
      const organisationObj = { isActive: true, ...data, slug: organisationSlug };
      const organisation = await organisationRepository.create(organisationObj);
      return organisation;
    }
    logger.info(`Organization exist for given slug ${organisationSlug}`);
    throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organization slug already created');
  };

  const findOrganizationByOrganizationId = async (organisationId) =>
    organisationRepository.findBy(['id', 'name', 'logo', 'type', 'slug'], { id: organisationId, isActive: true });

  const bulkCreateOrganization = async (organisations) => organisationRepository.bulkCreate(organisations);

  const findAllOrgByName = async (companyNames) => organisationRepository.findAllBy(['id', 'name', 'slug'], { name: companyNames });

  const findOrgBySlug = async (slug) => organisationRepository.findBy(['id', 'name', 'slug'], { slug });

  const updateOrganisation = async ({ organisationId, body }) => {
    const { actionBody, actionName } = body;
    switch (actionName) {
      case 'CHANGE_ORG_NAME':
        {
          const { exist: isOrganizationSlugExist, slug: organisationSlug } = await _isOrganisationSlugExist({ organisationName: actionBody.name });
          if (!isOrganizationSlugExist) {
            actionBody.slug = organisationSlug;
            organisationRepository.update(actionBody, organisationId);
          }
        }
        return { slug: actionBody.slug };
      case 'DELETE_ORG':
        {
          const { exist: isOrganizationSlugExist, slug: organisationSlug } = await _isOrganisationSlugExist({ organisationName: actionBody.name });
          if (!isOrganizationSlugExist) {
            actionBody.slug = organisationSlug;
            organisationRepository.update(actionBody, organisationId);
          }
        }
        return {};
      default:
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Action is invalid');
    }
  };

  return {
    bulkCreateOrganization,
    createOrganization,
    findOrganizationByOrganizationId,
    findAllOrgByName,
    findOrgBySlug,
    updateOrganisation,
    createOrganisationSlug,
  };
});
