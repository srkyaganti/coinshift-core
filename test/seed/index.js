const { services, repositories, sequelize, logger, constants, ioredis } = require('../factory');

describe('Seed Data', async () => {
  it('Database Migration', async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    await sequelize.sync({ force: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
    await ioredis.redisClient.flushall();
    await logger.info('Tables created and redis is flushed');
    const roleManagementService = services('roleManagementService');
    const networkTokenService = services('networkTokenService');

    await roleManagementService.addRole({ role: constants.USER_ROLES.ADMIN });
    await roleManagementService.addRole({ role: constants.USER_ROLES.MODERATOR });
    await networkTokenService.createNetworkToken({
      address: '0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8',
      networkId: '4',
      networkType: 'evm',
      symbol: 'DAI',
      name: 'DAI',
      source: 'COINSHIFT',
      sourceId: '',
      priceSource: 'COINSHIFT',
      priceSourceId: '',
      logoUrl: 'https://assets.coingecko.com/coins/images/9956/large/4943.png?1636636734',
      decimal: 18,
    });
  });

  it('Seed Data', async () => {
    const roleManagementService = services('roleManagementService');
    const userService = services('userService');
    const userOrganisationRepository = repositories('userOrganisationRepository');
    const userAdditionalInfoRepository = repositories('userAdditionalInfoRepository');
    const resourceActionRepository = repositories('resourceActionRepository');
    const organisationRepository = repositories('organisationRepository');
    const userOrganisationService = services('userOrganisationService');
    const organisationService = services('organisationService');
    const userAccountOrganisationService = services('userAccountOrganisationService');
    const users = [
      { walletAddress: '0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f', name: 'Vikram', user_additional_info: { isAuthenticated: 1, isVerified: 0 } },
    ];
    const usersCreated = await userService.bulkCreateUsers(users);
    const adminUserId = usersCreated[0]?.id;
    const mixin = { createdBy: adminUserId, updatedBy: adminUserId };
    await userService.updateUser(mixin, adminUserId);
    await roleManagementService.addRole({ role: constants.USER_ROLES.SUPER_ADMIN, mixin });
    const roleAdminInserted = await roleManagementService.getRoleByRoleName(constants.USER_ROLES.ADMIN);
    if (!roleAdminInserted) {
      await roleManagementService.addRole({ role: constants.USER_ROLES.ADMIN, mixin });
    }
    const userOrganisation = await userOrganisationService.createUserOrganisation({ organisationName: 'COINSHIFT', userId: adminUserId });
    const { organisationId } = userOrganisation;
    const { slug } = await organisationService.findOrganizationByOrganizationId(organisationId);
    // const callData = await userAccountOrganisationService.bulkCreateAccount({
    //   body: {
    //     orgAccounts: [
    //       {
    //         organisationSlug: slug,
    //         accounts: [
    //           {
    //             threshold: 1,
    //             networkId: 4,
    //             source: 'GNOSIS',
    //             // accountAddress: '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324',
    //             isImported: false,
    //             owners: [{ walletAddress: '0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9', name: 'owner1' }],
    //           },
    //         ],
    //       },
    //     ],
    //   },
    //   userId: adminUserId,
    //   walletAddress: users[0].walletAddress,
    // });
    // await tokenBalanceService.getAccountBalances({ accounts: ['0x62c236edf6310a0298e54cca8d6fa6a0cbf9b324'], networkType: 'evm' });
    await userOrganisationRepository.update(mixin, organisationId, adminUserId);
    await organisationRepository.update(mixin, organisationId);
    await userAdditionalInfoRepository.update(mixin, adminUserId);
    await roleManagementService.addResources([
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'ADD_ROLE', actionType: 'CREATE', allowedFields: ['*'] }] },
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'LIST_ROLES', actionType: 'LIST', allowedFields: ['*'] }] },
      { resourceName: 'ORGANIZATION', resourceActions: [{ actionName: 'CHANGE_ROLE', actionType: 'UPDATE', allowedFields: ['*'] }] },
    ]);
    const addRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'ADD_ROLE' });
    const listRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'LIST_ROLES' });
    const changeRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'CHANGE_ROLE' });
    const roleObj = await roleManagementService.getRoleByRoleName(constants.USER_ROLES.SUPER_ADMIN);
    await roleManagementService.assignResourceToRole({
      roleId: roleObj.id,
      resources: [addRoleResourceAction.id, listRoleResourceAction.id, changeRoleResourceAction.id],
    });
    // logger.info(`CallData :: ${JSON.stringify(callData)}`);
    logger.info('Seed Data created');
  });

  it('Sync Network Token', async () => {
    const networkTokenJobService = services('networkTokenJobService');
    await networkTokenJobService.init();
  });

  it('Sync Network Token Prices', async () => {
    const syncTokenPricesJob = services('syncTokenPricesJob');
    await syncTokenPricesJob.init();
  });
});
