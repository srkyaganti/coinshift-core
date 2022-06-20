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
    const notifications = [
      { name: 'CREATE_TRANSACTION', action: 'initiated', title: "'Transaction Initiated'", actionName: "'CREATE_TRANSACTION'" },
      { name: 'CREATE_PROPOSAL', action: 'proposed', title: "'Transaction Proposal Initiated'", actionName: "'CREATE_PROPOSAL'" },
      { name: 'TRANSACTION_APPROVE', action: 'approved', title: "'Transaction Approval'", actionName: "'TRANSACTION_APPROVE'" },
      { name: 'TRANSACTION_REJECT', action: 'reject', title: "'Transaction Rejection'", actionName: "'TRANSACTION_REJECT'" },
      { name: 'TRANSACTION_APPROVE_EXECUTE', action: 'executed', title: "'Transaction Executed'", actionName: "'TRANSACTION_APPROVE_EXECUTE'" },
      { name: 'TRANSACTION_REJECT_EXECUTE', action: 'rejected', title: "'Transaction Rejected'", actionName: "'TRANSACTION_REJECT_EXECUTE'" },
      { name: 'PROPOSAL_DISCARD', action: 'rejected', title: "'Proposal Rejected'", actionName: "'PROPOSAL_DISCARD'" },
      { name: 'TRANSACTION_CONFIRMED', action: 'confirmed', title: "'Transaction Confirmed'", actionName: "'TRANSACTION_CONFIRMED'" },
      { name: 'TRANSACTION_FAILED', action: 'failed', title: "'Transaction Failed'", actionName: "'TRANSACTION_FAILED'" },
    ];
    for (const notification of notifications) {
      await notificationConfigRepository.createNotificationConfig({
        name: notification.name,
        config: {
          variables: [
            { key: 'slug', valueExpr: 'organisation.slug' },
            { key: 'senderId', valueExpr: 'user.id' },
            { key: 'transactionId', valueExpr: 'transaction.id' },
            { key: 'userId', valueExpr: 'userId' },
            { key: 'name', valueExpr: 'user.name' },
            { key: 'amount', valueExpr: 'transaction.fiatBalance' },
            { key: 'accountName', valueExpr: 'account.name' },
            { key: 'accountAddress', valueExpr: 'account.accountAddress' },
            { key: 'networkShortName', valueExpr: 'network.networkShortName' },
            { key: 'organisationId', valueExpr: 'organisation.id' },
            { key: 'renderType', valueExpr: "'BELL'" },
            { key: 'title', valueExpr: notification.title },
          ],
        },
        actionConfig: {
          actionVariables: [
            {
              key: 'transactionUrl',
              valueExpr: "'/organisations/<%= organisation.slug %>/transactions/<%= transaction.id %>'",
              isEjs: true,
            },
          ],
        },
        rule: 1,
        notificationType: 'push',
        template: !['confirmed', 'failed'].includes(notification.action)
          ? `<%=  name %> has ${notification.action} transfer of <%= amount %> USD`
          : `Transaction has been ${notification.action}`,
        templateType: 'TEXT',
      });
    }
    await notificationConfigRepository.createNotificationConfig({
      name: 'IMPORT_SAFE',
      config: {
        variables: [
          { key: 'slug', valueExpr: 'organisation.slug' },
          { key: 'senderId', valueExpr: 'user.id' },
          { key: 'userId', valueExpr: 'userId' },
          { key: 'name', valueExpr: 'user.name' },
          { key: 'account', valueExpr: 'account.name' },
          { key: 'accountAddress', valueExpr: 'account.accountAddress' },
          { key: 'networkShortName', valueExpr: 'network.networkShortName' },
          { key: 'organisationId', valueExpr: 'organisation.id' },
          { key: 'renderType', valueExpr: "'WS'" },
          { key: 'title', valueExpr: "'Safe Imported'" },
        ],
      },
      actionConfig: {},
      rule: 1,
      notificationType: 'push',
      template: `<%= name %> has imported the safe <%= accountAddress %> successfully`,
      templateType: 'TEXT',
    });

    await notificationConfigRepository.createNotificationConfig({
      name: 'CREATE_SAFE',
      config: {
        variables: [
          { key: 'slug', valueExpr: 'organisation.slug' },
          { key: 'senderId', valueExpr: 'user.id' },
          { key: 'userId', valueExpr: 'userId' },
          { key: 'name', valueExpr: 'user.name' },
          { key: 'account', valueExpr: 'account.name' },
          { key: 'accountAddress', valueExpr: 'account.accountAddress' },
          { key: 'networkShortName', valueExpr: 'network.networkShortName' },
          { key: 'networkName', valueExpr: 'network.name' },
          { key: 'organisationId', valueExpr: 'organisation.id' },
          { key: 'renderType', valueExpr: "'BELL'" },
          { key: 'title', valueExpr: "'Safe Created'" },
        ],
      },
      actionConfig: {},
      rule: 1,
      notificationType: 'push',
      template: `<%= name %> has created a new  <%= accountAddress %> on <%= networkName %>`,
      templateType: 'TEXT',
    });

    await notificationConfigRepository.createNotificationConfig({
      name: 'SAFE_CREATION_REQUEST_SUBMISSION',
      config: {
        variables: [
          { key: 'slug', valueExpr: 'organisation.slug' },
          { key: 'senderId', valueExpr: 'user.id' },
          { key: 'userId', valueExpr: 'userId' },
          { key: 'name', valueExpr: 'user.name' },
          { key: 'account', valueExpr: 'account.name' },
          { key: 'accountAddress', valueExpr: 'account.accountAddress' },
          { key: 'networkShortName', valueExpr: 'network.networkShortName' },
          { key: 'networkName', valueExpr: 'network.name' },
          { key: 'organisationId', valueExpr: 'organisation.id' },
          { key: 'renderType', valueExpr: "'BELL'" },
          { key: 'title', valueExpr: "'Create Safe Transaction Submitted'" },
        ],
      },
      actionConfig: {
        actionVariables: [
          {
            key: 'exploreUrl',
            valueExpr: 'exploreUrl',
          },
        ],
      },
      rule: 1,
      notificationType: 'push',
      template: `<%= name %> has submitted a create safe transaction. Click here to view on explore.`,
      templateType: 'TEXT',
    });

    await notificationConfigRepository.createNotificationConfig({
      name: 'ALL_SAFE_IMPORTED',
      config: {
        variables: [
          { key: 'slug', valueExpr: 'organisation.slug' },
          { key: 'userId', valueExpr: 'userId' },
          { key: 'numberOfAccounts', valueExpr: 'numberOfAccounts' },
          { key: 'organisationId', valueExpr: 'organisation.id' },
          { key: 'renderType', valueExpr: "'WS'" },
          { key: 'title', valueExpr: "'Safes Imported'" },
        ],
      },
      actionConfig: {},
      rule: 1,
      notificationType: 'push',
      template: `You have imported <%= numberOfAccounts %> accounts successfully`,
      templateType: 'TEXT',
    });

    const ownerMangementNotifications = [
      { name: 'ADD_OWNER', title: "'Transaction Initiated'", action: 'initiated', operation: 'add owner', actionName: "'CREATE_TRANSACTION'" },
      { name: 'REMOVE_OWNER', title: "'Transaction Initiated'", action: 'initiated', operation: 'remove owner', actionName: "'CREATE_TRANSACTION'" },
      {
        name: 'REPLACE_OWNER',
        title: "'Transaction Initiated'",
        action: 'initiated',
        operation: 'replace owner',
        actionName: "'CREATE_TRANSACTION'",
      },
      {
        name: 'CHANGE_THRESHOLD',
        title: "'Transaction Initiated'",
        action: 'initiated',
        operation: 'change threshold',
        actionName: "'CREATE_TRANSACTION'",
      },
      {
        name: 'ADD_OWNER_TRANSACTION_APPROVE',
        title: "'Transaction Approval'",
        action: 'approved',
        operation: 'add owner',
        actionName: "'TRANSACTION_APPROVE'",
      },
      {
        name: 'REMOVE_OWNER_TRANSACTION_APPROVE',
        title: "'Transaction Approval'",
        action: 'approved',
        operation: 'remove owner',
        actionName: "'TRANSACTION_APPROVE'",
      },
      {
        name: 'CHANGE_THRESHOLD_TRANSACTION_APPROVE',
        title: "'Transaction Approval'",
        action: 'approved',
        operation: 'change threshold',
        actionName: "'TRANSACTION_APPROVE'",
      },
      {
        name: 'REPLACE_OWNER_TRANSACTION_APPROVE',
        title: "'Transaction Approval'",
        action: 'approved',
        operation: 'replace owner',
        actionName: "'TRANSACTION_APPROVE'",
      },
      {
        name: 'ADD_OWNER_TRANSACTION_REJECT',
        title: "'Transaction Rejection'",
        action: 'rejected',
        operation: 'add owner',
        actionName: "'TRANSACTION_REJECT'",
      },
      {
        name: 'REMOVE_OWNER_TRANSACTION_REJECT',
        title: "'Transaction Rejection'",
        action: 'rejected',
        operation: 'remove owner',
        actionName: "'TRANSACTION_REJECT'",
      },
      {
        name: 'CHANGE_THRESHOLD_TRANSACTION_REJECT',
        title: "'Transaction Rejection'",
        action: 'rejected',
        operation: 'change threshold',
        actionName: "'TRANSACTION_REJECT'",
      },
      {
        name: 'REPLACE_OWNER_TRANSACTION_REJECT',
        title: "'Transaction Rejection'",
        action: 'rejected',
        operation: 'replace owner',
        actionName: "'TRANSACTION_REJECT'",
      },
      {
        name: 'ADD_OWNER_TRANSACTION_APPROVE_EXECUTE',
        title: "'Transaction Executed'",
        action: 'executed',
        operation: 'add owner',
        actionName: "'TRANSACTION_APPROVE_EXECUTE'",
      },
      {
        name: 'REMOVE_OWNER_TRANSACTION_APPROVE_EXECUTE',
        title: "'Transaction Executed'",
        action: 'executed',
        operation: 'remove owner',
        actionName: "'TRANSACTION_APPROVE_EXECUTE'",
      },
      {
        name: 'CHANGE_THRESHOLD_TRANSACTION_APPROVE_EXECUTE',
        title: "'Transaction Executed'",
        action: 'executed',
        operation: 'change threshold',
        actionName: "'TRANSACTION_APPROVE_EXECUTE'",
      },
      {
        name: 'REPLACE_OWNER_TRANSACTION_APPROVE_EXECUTE',
        title: "'Transaction Executed'",
        action: 'executed',
        operation: 'replace owner',
        actionName: "'TRANSACTION_APPROVE_EXECUTE'",
      },
      {
        name: 'ADD_OWNER_TRANSACTION_REJECT_EXECUTE',
        title: "'Transaction Rejected'",
        action: 'executed',
        operation: 'add owner',
        actionName: "'TRANSACTION_REJECT_EXECUTE'",
      },
      {
        name: 'REMOVE_OWNER_TRANSACTION_REJECT_EXECUTE',
        title: "'Transaction Rejected'",
        action: 'executed',
        operation: 'remove owner',
        actionName: "'TRANSACTION_REJECT_EXECUTE'",
      },
      {
        name: 'CHANGE_THRESHOLD_TRANSACTION_REJECT_EXECUTE',
        title: "'Transaction Rejected'",
        action: 'executed',
        operation: 'change threshold',
        actionName: "'TRANSACTION_REJECT_EXECUTE'",
      },
      {
        name: 'REPLACE_OWNER_TRANSACTION_REJECT_EXECUTE',
        title: "'Transaction Rejected'",
        action: 'executed',
        operation: 'replace owner',
        actionName: "'TRANSACTION_REJECT_EXECUTE'",
      },
      {
        name: 'ADD_OWNER_TRANSACTION_CONFIRMED',
        title: "'Transaction Confirmed'",
        action: 'confirmed',
        operation: 'add owner',
        actionName: "'TRANSACTION_CONFIRMED'",
      },
      {
        name: 'REMOVE_OWNER_TRANSACTION_CONFIRMED',
        title: "'Transaction Confirmed'",
        action: 'confirmed',
        operation: 'remove owner',
        actionName: "'TRANSACTION_CONFIRMED'",
      },
      {
        name: 'CHANGE_THRESHOLD_TRANSACTION_CONFIRMED',
        title: "'Transaction Confirmed'",
        action: 'confirmed',
        operation: 'change threshold',
        actionName: "'TRANSACTION_CONFIRMED'",
      },
      {
        name: 'REPLACE_OWNER_TRANSACTION_CONFIRMED',
        title: "'Transaction Confirmed'",
        action: 'confirmed',
        operation: 'replace owner',
        actionName: "'TRANSACTION_CONFIRMED'",
      },
      {
        name: 'ADD_OWNER_TRANSACTION_FAILED',
        title: "'Transaction Failed'",
        action: 'failed',
        operation: 'add owner',
        actionName: "'TRANSACTION_FAILED'",
      },
      {
        name: 'REMOVE_OWNER_TRANSACTION_FAILED',
        title: "'Transaction Failed'",
        action: 'failed',
        operation: 'remove owner',
        actionName: "'TRANSACTION_FAILED'",
      },
      {
        name: 'CHANGE_THRESHOLD_TRANSACTION_FAILED',
        title: "'Transaction Failed'",
        action: 'failed',
        operation: 'change threshold',
        actionName: "'TRANSACTION_FAILED'",
      },
      {
        name: 'REPLACE_OWNER_TRANSACTION_FAILED',
        title: "'Transaction Failed'",
        action: 'failed',
        operation: 'replace owner',
        actionName: "'TRANSACTION_FAILED'",
      },
    ];

    for (const notification of ownerMangementNotifications) {
      await notificationConfigRepository.createNotificationConfig({
        name: notification.name,
        config: {
          variables: [
            { key: 'slug', valueExpr: 'organisation.slug' },
            { key: 'senderId', valueExpr: 'user.id' },
            { key: 'transactionId', valueExpr: 'transaction.id' },
            { key: 'userId', valueExpr: 'userId' },
            { key: 'name', valueExpr: 'user.name' },
            { key: 'accountName', valueExpr: 'account.name' },
            { key: 'accountAddress', valueExpr: 'account.accountAddress' },
            { key: 'networkShortName', valueExpr: 'network.networkShortName' },
            { key: 'organisationId', valueExpr: 'organisation.id' },
            { key: 'renderType', valueExpr: "'BELL'" },
            { key: 'title', valueExpr: notification.title },
            { key: 'actionName', valueExpr: notification.actionName },
          ],
        },
        actionConfig: {
          actionVariables: [
            {
              key: 'transactionUrl',
              valueExpr: "'/organisations/<%= organisation.slug %>/transactions/<%= transaction.id %>'",
              isEjs: true,
            },
          ],
        },
        rule: 1,
        notificationType: 'push',
        template: `<%= name %> has ${notification.action} a transaction to ${notification.operation}`,
        templateType: 'TEXT',
      });
    }

    await networkTokenService.createNetworkToken({
      address: '0xc3dbf84Abb494ce5199D5d4D815b10EC29529ff8',
      networkId: '4',
      networkType: 'evm',
      symbol: 'DAI',
      name: 'DAI',
      source: 'COIN_GECKO',
      sourceId: 'dai',
      priceSource: 'COIN_GECKO',
      priceSourceId: 'dai',
      logoUrl: 'https://assets.coingecko.com/coins/images/9956/large/4943.png?1636636734',
      decimal: 18,
    });
    await networkTokenService.createNetworkToken({
      address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
      networkId: '4',
      networkType: 'evm',
      symbol: 'WETH',
      name: 'WETH',
      source: 'COIN_GECKO',
      sourceId: 'weth',
      priceSource: 'COIN_GECKO',
      priceSourceId: 'weth',
      logoUrl: 'https://assets.coingecko.com/coins/images/2518/large/weth.png?1628852295',
      decimal: 18,
    });
    // USDT
    await networkTokenService.createNetworkToken({
      address: '0xD9BA894E0097f8cC2BBc9D24D308b98e36dc6D02',
      networkId: '4',
      networkType: 'evm',
      symbol: 'USDT',
      name: 'USDT',
      source: 'COIN_GECKO',
      sourceId: 'tether',
      priceSource: 'COIN_GECKO',
      priceSourceId: 'tether',
      logoUrl: 'https://assets.coingecko.com/coins/images/325/large/Tether-logo.png?1598003707',
      decimal: 18,
    });
    // USDC
    await networkTokenService.createNetworkToken({
      address: '0xeb8f08a975Ab53E34D8a0330E0D34de942C95926',
      networkId: '4',
      networkType: 'evm',
      symbol: 'USDC',
      name: 'USDC',
      source: 'COIN_GECKO',
      sourceId: 'usd-coin',
      priceSource: 'COIN_GECKO',
      priceSourceId: 'usd-coin',
      logoUrl: 'https://assets.coingecko.com/coins/images/6319/large/USD_Coin_icon.png?1547042389',
      decimal: 18,
    });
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
          // { networkId: 1, accountAddress: '0x68A99f89E475a078645f4BAC491360aFe255Dff1' },
          // { networkId: 1, accountAddress: '0x5e14ed9dCeE22ba758E8de482301028b261c4a14' },
          { networkId: 4, accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df' },
          // { networkId: 1, accountAddress: '0x81748A30DF9c32b654ccb135502C65C45758F25b' },
          // { networkId: 1, accountAddress: '0x2EF2E49695F00fa835fB851c0575822f5f076a13' },
          // { networkId: 1, accountAddress: '0x10A19e7eE7d7F8a52822f6817de8ea18204F2e4f' },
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
});
