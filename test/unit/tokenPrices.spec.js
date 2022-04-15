const { services, constants, logger } = require('../factory');

describe('Token Prices', () => {
  it('Get users by accountId organisationId', async () => {
    const userAccountOrgUtilService = services('userAccountOrgUtilService');
    const result = await userAccountOrgUtilService.getUsersByOrgIdAccountId({
      accountId: '8810e7aa-0c18-48aa-87ee-e736c78aaff7',
      organisationId: '97e3b8a7-ac53-4ba9-8134-b7548cc7976e',
    });
    logger.info(result);
  });

  it('Create or find users by accountId organisationId', async () => {
    const userOrganisationService = services('userOrganisationService');
    const roleManagementService = services('roleManagementService');
    const memberRole = await roleManagementService.getRoleByRoleName(constants.USER_ROLES.MEMBER);
    const result = await userOrganisationService.findOrCreateUserOrganisation({
      userId: '8810e7aa-0c18-48aa-87ee-e736c78aaff7',
      organisationId: '97e3b8a7-ac53-4ba9-8134-b7548cc7976e',
      role: memberRole,
    });
    logger.info(result);
  });
});
