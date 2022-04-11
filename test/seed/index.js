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
    await notificationConfigRepository.createNotificationConfig({
      name: 'createTransaction',
      config: {
        toExpr: 'user.mobile',
        variables: [
          { key: 'userId', valueExpr: 'user_id' },
          { key: 'title', valueExpr: "'payment initiated'" },
          { key: 'render_type', valueExpr: "'bell'" },
          { key: 'connectionId', valueExpr: 'connection_id' },
          { key: 'organisationId', valueExpr: 'organisation_id' },
        ],
        toDialCodeExpr: 'dial_code',
      },
      rule: 1,
      notificationType: 'push',
      template: '<%=  userId %> is Starting Now.!! ',
      templateType: 'TEXT',
    });
    // DAI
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
    // ETH
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: '4',
    //   networkType: 'evm',
    //   symbol: 'ETH',
    //   name: 'ETH',
    //   source: 'COIN_GECKO',
    //   sourceId: 'weth',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'weth',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/2518/large/weth.png?1628852295',
    //   decimal: 18,
    // });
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
      symbol: 'USDT',
      name: 'USDT',
      source: 'COIN_GECKO',
      sourceId: 'usd-coin',
      priceSource: 'COIN_GECKO',
      priceSourceId: 'usd-coin',
      logoUrl: 'https://assets.coingecko.com/coins/images/6319/large/USD_Coin_icon.png?1547042389',
      decimal: 18,
    });

    // // Adding native tokens on production chains
    // // Mainnet ETH
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: '1',
    //   networkType: 'evm',
    //   symbol: 'ETH',
    //   name: 'Ethereum',
    //   source: 'COIN_GECKO',
    //   sourceId: 'weth',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'weth',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
    //   decimal: 18,
    // });
    // // Polygon MATIC
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: '1',
    //   networkType: 'evm',
    //   symbol: 'MATIC',
    //   name: 'Polygon',
    //   source: 'COIN_GECKO',
    //   sourceId: 'matic',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'matic',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/4713/small/matic-token-icon.png?1624446912',
    //   decimal: 18,
    // });
    // // BSC BNB
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: '56',
    //   networkType: 'evm',
    //   symbol: 'ETH',
    //   name: 'Ethereum',
    //   source: 'COIN_GECKO',
    //   sourceId: 'wbnb',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'wbnb',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png?1644979850',
    //   decimal: 18,
    // });
    // // Avalanche AVAX
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: 'Avalanche',
    //   networkType: 'evm',
    //   symbol: 'AVAX',
    //   name: 'Avalanche',
    //   source: 'COIN_GECKO',
    //   sourceId: 'avalanche-2',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'avalanche-2',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/12559/small/coin-round-red.png',
    //   decimal: 18,
    // });
    // // Arbitrum AETH
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: 'Avalanche',
    //   networkType: 'evm',
    //   symbol: 'AETH',
    //   name: 'Ethereum',
    //   source: 'COIN_GECKO',
    //   sourceId: 'weth',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'weth',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
    //   decimal: 18,
    // });
    // // xDAI XDAI
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: 'Avalanche',
    //   networkType: 'evm',
    //   symbol: 'XDAI',
    //   name: 'XDAI',
    //   source: 'COIN_GECKO',
    //   sourceId: 'xdai',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'xdai',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/11062/small/Identity-Primary-DarkBG.png?1638372986',
    //   decimal: 18,
    // });
    // // Optimism OETH
    // await networkTokenService.createNetworkToken({
    //   address: '0x0000000000000000000000000000000000000000',
    //   networkId: 'Avalanche',
    //   networkType: 'evm',
    //   symbol: 'OETH',
    //   name: 'Ethereum',
    //   source: 'COIN_GECKO',
    //   sourceId: 'weth',
    //   priceSource: 'COIN_GECKO',
    //   priceSourceId: 'weth',
    //   logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
    //   decimal: 18,
    // });
  });

  it('Seed Data', async () => {
    const organisationService = services('organisationService');
    const roleManagementService = services('roleManagementService');
    const { USER_ROLES } = constants;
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
    const organisation = await organisationService.createOrganization({ name: 'COINSHIFT' });
    const userOrganisation = await userOrganisationService.createUserOrganisation({
      organisationId: organisation.id,
      userId: adminUserId,
      role: USER_ROLES.ADMIN,
    });
    const { organisationId } = userOrganisation;
    // import safe
    const startTime = performance.now();
    await userAccountOrganisationService.importSafe({
      body: {
        source: 'GNOSIS',
        accounts: [
          // { networkId: 4, accountAddress: '0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324' },
          { networkId: 1, accountAddress: '0x68A99f89E475a078645f4BAC491360aFe255Dff1' },
          { networkId: 4, accountAddress: '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df' },
          // { networkId: 4, accountAddress: '0x957Dadca4Dd27AFefD51D4f3630C7c232FF6c843' },
          // { networkId: 4, accountAddress: '0x7639CCfc7d2A133f3c659046734FC4EBfC3CdC82' },
          // { networkId: 4, accountAddress: '0xECD20be702d16A500CaD985cbD53b71c7D55D60e' },
          // { networkId: 4, accountAddress: '0x72057F748f47E62fdaE784f179B6cC00920c9090' },
          // { networkId: 4, accountAddress: '0xEEd8c1e6F33f1B33588e101C1fab72323Ea4470f' },
          // { networkId: 4, accountAddress: '0x84E508Ca2A79a9e5b5b26EBF1d10CA528eedf88e' },
          // { networkId: 4, accountAddress: '0x82E67B2D61e54039b18282B40A8024b2B8a82AeA' },
          // { networkId: 4, accountAddress: '0x123182e3811a480f2D32E4963Ce019269eE1746c' },
          // { networkId: 4, accountAddress: '0x08639fc1BE35eE441b41112652a740d724c4F8F3' },
          // { networkId: 4, accountAddress: '0x67b66807bF87aeaB3B8899024952Babc4DdF680f' },
        ],
      },
      userId: adminUserId,
      walletAddress: users[0].walletAddress,
      organisationId,
    });
    const endTime = performance.now();
    logger.info(`Time took to import safe :: ${endTime - startTime} milliseconds`);
    await userOrganisationRepository.update(mixin, organisationId, adminUserId);
    await organisationRepository.update(mixin, organisationId);
    await userAdditionalInfoRepository.update(mixin, adminUserId);
    await roleManagementService.addResources([
      { resourceName: 'RBAC', resourceActions: [{ actionName: 'ADD_ROLE', actionType: 'CREATE', allowedFields: ['*'] }] },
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

  it.only('Sync Network Token', async () => {
    const networkTokenJobService = services('networkTokenJobService');
    await networkTokenJobService.init();
  });

  it('Sync Network Token Prices', async () => {
    const syncTokenPricesJob = services('syncTokenPricesJob');
    await syncTokenPricesJob.init();
  });
});
