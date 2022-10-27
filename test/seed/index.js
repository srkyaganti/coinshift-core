const allNotifications = require('./fixtures/notifications');
const allTokens = require('./fixtures/tokens');
const { services, repositories, sequelize, logger, constants, ioredis, web3, dynamo } = require('../factory');

describe('Seed Data', async () => {
  it('Database Migration', async () => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;', { raw: true });
    await sequelize.sync({ force: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;', { raw: true });
    await ioredis.redisClient.flushall();
    await dynamo.dynamo.createTables();
    await logger.info('Tables of mysql and dynamo created and redis is flushed');
    const roleManagementService = services('roleManagementService');
    const networkTokenService = services('networkTokenService');

    await roleManagementService.addRole({ role: constants.USER_ROLES.ADMIN });
    await roleManagementService.addRole({ role: constants.USER_ROLES.MODERATOR });
    await roleManagementService.addRole({ role: constants.USER_ROLES.MEMBER });
    const notificationConfigRepository = repositories('notificationConfigRepository');

    // for stream payouts
    for (const notificationEntity of Object.values(allNotifications)) {
      const { rule, templateType } = notificationEntity.generic;
      let { actionConfig, config, notificationType } = notificationEntity.generic;
      for (const notification of notificationEntity.data) {
        if (notification.config) {
          config = notification.config;
        }
        if (notification.notificationType) {
          notificationType = notification.notificationType;
        }
        const configClone = JSON.parse(JSON.stringify(config));
        const { name, title, template, actionName } = notification;
        if (notification.actionConfig) {
          actionConfig = notification.actionConfig;
        }

        configClone.variables.push({ key: 'title', valueExpr: title });
        configClone.variables.push({ key: 'actionName', valueExpr: actionName });
        await notificationConfigRepository.createNotificationConfig({
          name,
          config: configClone,
          actionConfig,
          rule,
          notificationType,
          template,
          templateType,
        });
      }
    }
    const allTokensPromises = [];
    for (const token of allTokens.tokens) {
      allTokensPromises.push(networkTokenService.createNetworkToken(token));
    }
    await Promise.all(allTokensPromises);
  });

  it('Sync Network Token', async () => {
    const networkTokenJobService = services('networkTokenJobService');
    await networkTokenJobService.init();
  });

  it('Sync Network Top Token', async () => {
    const networkTokenJobService = services('networkTokenJobService');
    await networkTokenJobService.initTopCoins();
  });

  it('Sync Network Token Prices', async () => {
    const syncTokenPricesJob = services('syncTokenPricesJob');
    await syncTokenPricesJob.init();
  });

  it('Seed Data', async () => {
    const organisationService = services('organisationService');
    const roleManagementService = services('roleManagementService');
    const userService = services('userService');
    const userOrganisationRepository = repositories('userOrganisationRepository');
    const userAdditionalInfoRepository = repositories('userAdditionalInfoRepository');
    const resourceActionRepository = repositories('resourceActionRepository');
    const organisationRepository = repositories('organisationRepository');
    const userOrganisationService = services('userOrganisationService');
    const userAccountOrganisationService = services('userAccountOrganisationService');
    const users = [
      {
        walletAddress: web3.toCheckSum('0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f'),
        name: 'Vikram',
        user_additional_info: { isAuthenticated: 1, isVerified: 0 },
      },
      {
        walletAddress: web3.toCheckSum('0x80c2dd86E2B395f4ceF6C3B4EFcB7c665A1A96A9'),
        name: 'Kamlesh',
        user_additional_info: { isAuthenticated: 1, isVerified: 0 },
      },
    ];
    const usersCreated = await userService.bulkCreateUsers(users);
    const adminUserId = usersCreated[0].get({ plain: true }).id;
    const secondUserId = usersCreated[1].get({ plain: true }).id;
    const mixin = { createdBy: adminUserId, updatedBy: adminUserId };
    await userService.updateUser(mixin, adminUserId);
    await userService.updateUser(mixin, secondUserId);
    await roleManagementService.addRole({ role: constants.USER_ROLES.SUPER_ADMIN, mixin });
    const roleAdminInserted = await roleManagementService.getRoleByRoleName(constants.USER_ROLES.SUPER_ADMIN);
    const organisation = await organisationService.createOrganization({ name: 'COINSHIFT' });
    const userOrganisation = await userOrganisationService.createUserOrganisation({
      organisationId: organisation.id,
      userId: adminUserId,
      role: roleAdminInserted,
      status: constants.ORGANISATION_STATUS.CREATED,
    });
    await userOrganisationService.createUserOrganisation({
      organisationId: organisation.id,
      userId: secondUserId,
      role: roleAdminInserted,
      status: constants.ORGANISATION_STATUS.CREATED,
    });
    const { organisationId } = userOrganisation;
    // import safe
    const startTime = performance.now();
    await userAccountOrganisationService.importSafe({
      body: {
        source: 'GNOSIS',
        accounts: [
          { networkId: 1, accountAddress: '0x2649CC6E4178768793898c76D0Ab5b950b15eEae' },
          // { networkId: 1, accountAddress: '0x5e14ed9dCeE22ba758E8de482301028b261c4a14' },
          // { networkId: 4, accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df' },
          // { networkId: 1, accountAddress: '0x81748A30DF9c32b654ccb135502C65C45758F25b' },
          // { networkId: 1, accountAddress: '0x2EF2E49695F00fa835fB851c0575822f5f076a13' },
          // { networkId: 1, accountAddress: '0x10A19e7eE7d7F8a52822f6817de8ea18204F2e4f' },
          { networkId: 137, accountAddress: '0xE57E4B7b9B39FCF8bb79A1a66adC486dCD6ae850' },
          // { networkId: 137, accountAddress: '0x5eDa34aBFDedB19833754f24590d691a618D81E9' },
          // { networkId: 137, accountAddress: '0x983CE151573011b31179395bC8Fca80afd70f1E2' },
          // { networkId: 1, accountAddress: '0x0a4061B2511A51c240cd03a3e2f78B99dEc48553' },
          // { networkId: 1, accountAddress: '0xfECA27229A3801b34591582B66C46c82a9bC9994' },
          // { networkId: 100, accountAddress: '0x46ED8970a579AC2Ba79Fc998fA1Dc1637d983CFa' },
          // { networkId: 100, accountAddress: '0x4779B46748Ef08eE03cD297e002810B60159d2Bc' },
          // { networkId: 43114, accountAddress: '0xb3f2Cb8fA6A3b78e000fC482c39fcCb1682617E3' },
          // { networkId: 4, accountAddress: '0x8c66e266eF471B13401ffd7415606128f9698bF3' },
          // { networkId: 137, accountAddress: '0x93d70cAA55354e66a437Ab187E1cC05df7dfc7Fb' },
          // { networkId: 137, accountAddress: '0x12dEE2880D1039686Cf821f34A8C33fB3395B414' },
          // { networkId: 56, accountAddress: '0xBFc5aA4C01a9402f163359160CB48a15c060231E' },
          // { networkId: 56, accountAddress: '0xBFE23C69F9071Ac6f3EeAA9F1C814Aa5d61599a8' },
        ],
      },
      userId: adminUserId,
      walletAddress: users[0].walletAddress,
      organisationId,
    });
    const endTime = performance.now();
    logger.info(`Time took to import safe :: ${endTime - startTime} milliseconds`);
    await userOrganisationRepository.update(mixin, organisationId, adminUserId);
    await userOrganisationRepository.update({ createdBy: adminUserId, updatedBy: adminUserId }, organisationId, secondUserId);
    await organisationRepository.update(mixin, organisationId);
    await userAdditionalInfoRepository.update(mixin, adminUserId);
    await roleManagementService.addResources([
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'ADD_ROLE', actionType: 'CREATE', allowedFields: ['*'] }] },
      { resourceName: 'WHITELIST', resourceActions: [{ actionName: 'APPROVE_WHITELIST_INVITATION', actionType: 'UPDATE', allowedFields: ['*'] }] },
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'LIST_ROLES', actionType: 'LIST', allowedFields: ['*'] }] },
      { resourceName: 'ORGANISATION', resourceActions: [{ actionName: 'CHANGE_ROLE', actionType: 'UPDATE', allowedFields: ['*'] }] },
    ]);
    const addRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'ADD_ROLE' });
    const listRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'LIST_ROLES' });
    const changeRoleResourceAction = await resourceActionRepository.findBy(['id'], { actionName: 'CHANGE_ROLE' });
    const roleObj = await roleManagementService.getRoleByRoleName(constants.USER_ROLES.SUPER_ADMIN);
    await roleManagementService.assignResourceToRole({
      roleId: roleObj.id,
      resources: [addRoleResourceAction.id, listRoleResourceAction.id, changeRoleResourceAction.id],
    });

    logger.info('Seed Data created');
  });

  it('Sync Super Token', async () => {
    const superTokenSyncJobService = services('superTokenSyncJobService');
    await superTokenSyncJobService.sync();
  });
});
