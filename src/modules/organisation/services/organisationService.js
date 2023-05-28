const { define } = require('src/containerHelper');

module.exports = define(
  'organisationService',
  ({
    organisationRepository,
    CustomError,
    transactionHistoryService,
    constants: { RUNTIME_ERROR, GAS_PREFERENCES },
    logger,
    utils,
    userAccountOrgUtilService,
  }) => {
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

    const checkMetaTransactionStatusForOrganizationId = async (organisationId) => {
      const response = await organisationRepository.findBy(['metaTransactionsEnabled'], {
        id: organisationId,
        isActive: true,
      });
      logger.info(response);
      return response;
    };

    const findOrganizationByOrganizationId = async (organisationId) =>
      organisationRepository.findBy(['id', 'name', 'logo', 'type', 'slug', 'gasPreference'], {
        id: organisationId,
        isActive: true,
      });

    const bulkCreateOrganization = async (organisations) => organisationRepository.bulkCreate(organisations);

    const findAllOrgByName = async (companyNames) => organisationRepository.findAllBy(['id', 'name', 'slug'], { name: companyNames });

    const findOrgBySlug = async (slug) => organisationRepository.findBy(['id', 'name', 'slug'], { slug });

    const findOrgById = async (id) => organisationRepository.findBy(['id', 'name', 'slug', 'logo'], { id });

    const updateOrganisation = async ({ organisationId, body }) => {
      const { actions: orgActionsArray } = body;
      const result = {};
      if (orgActionsArray && orgActionsArray.length) {
        await Promise.all(
          orgActionsArray.map(async (item) => {
            const { actionBody, actionName } = item;
            switch (actionName) {
              case 'CHANGE_ORG_NAME':
                {
                  const { exist: isOrganizationSlugExist, slug: organisationSlug } = await _isOrganisationSlugExist({
                    organisationName: actionBody.name,
                  });
                  if (!isOrganizationSlugExist) {
                    actionBody.slug = organisationSlug;
                    organisationRepository.update(actionBody, organisationId);
                  }
                }
                result.CHANGE_ORG_NAME = { slug: actionBody.slug };
                break;
              case 'DELETE_ORG':
                organisationRepository.update(actionBody, organisationId);
                result.DELETE_ORG = { message: 'Org deleted' };
                break;
              case 'CHANGE_ORG_GAS':
                if (!GAS_PREFERENCES.includes(actionBody.gasPreference)) {
                  result.CHANGE_ORG_GAS = { message: 'Not valid Gas preference' };
                  break;
                }
                organisationRepository.update(actionBody, organisationId);
                result.CHANGE_ORG_GAS = { gasPreference: actionBody.gasPreference };
                break;
              default:
                result[actionName.toUpperCase()] = { message: 'Action is invalid' };
                break;
            }
          })
        );
        return result;
      }
      return null;
    };

    const getHistoricBalance = async ({ organisationId }) => {
      const userOrgAccounts = await userAccountOrgUtilService.getUserAccountOrgByOrgId(organisationId);
      const accountArr = userOrgAccounts.map((userOrgAccount) => userOrgAccount.account);
      for (const accountObj of accountArr) {
        transactionHistoryService.pullTransactionHistoryBySafeAddress({
          accountId: accountObj.accountId,
          accountAddress: accountObj.accountAddress,
          networkId: accountObj.networkId,
        });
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
      findOrgById,
      getHistoricBalance,
      checkMetaTransactionStatusForOrganizationId,
    };
  }
);
