const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationService',
  ({
    userService,
    accountService,
    userAccountOrganizationRepository,
    organizationService,
    transactionDecorator: { transaction },
    CustomError,
    constants,
    logger,
  }) => {
    const sequelizeListToMap = (list, key, value) => {
      const map = new Map();
      for (let item of list) {
        item = item.get({ plain: true });
        !map.get(item[key]) && map.set(item[key], item[value]);
      }
      return map;
    };

    const bulkCreateAccount = async (data) => {
      const { orgAccounts, userId, networkId } = data;
      orgAccounts.forEach(async (orgAccount) => {
        const userExist =
          await organizationService.findOrganizationByOrganizationId(
            orgAccount.organizationId
          );
        if (!userExist) {
          logger.info(
            `Organization does not exist for given ${orgAccount.organizationId}`
          );
          throw new CustomError(
            constants.RUNTIME_ERROR.code,
            constants.RUNTIME_ERROR.status,
            'Organization does not exists'
          );
        }
        const [accountAddrWallerAddMap, userAccountOrgArr] = [{}, []];
        const [accountArr, userArr] = [[], []];
        for (const account of orgAccounts.accounts) {
          accountArr.push({
            accountAddress: account.accountAddress,
            networkId,
            isActive: true,
          });
          for (const owner of account.owners) {
            accountAddrWallerAddMap[owner.walletAddress] =
              account.accountAddress;
            userArr.push({
              walletAddress: owner.walletAddress,
              isActive: true,
              user_additional_info: {
                isVerified: 0,
              },
            });
          }
        }
        const accountInstances =
          await accountService.findAccountByAccountAddresses(
            accountArr.map((account) => account.accountAddress)
          );
        const userInstances = await userService.findUserByWalletAddresses(
          userArr.map((user) => user.walletAddress)
        );
        // bulkCreate with associations change it later
        await transaction(async () => {
          accountInstances.push(
            ...(await accountService.bulkCreateAccounts(accountArr))
          );
          userInstances.push(...(await userService.bulkCreateUsers(userArr)));
          const accountAddressIdMap = sequelizeListToMap(
            accountInstances,
            'accountAddress',
            'id'
          );
          const wallerAddressUserIdMap = sequelizeListToMap(
            userInstances,
            'walletAddress',
            'id'
          );
          for (const [walletAddress, id] of wallerAddressUserIdMap.entries()) {
            userAccountOrgArr.push({
              accountId: accountAddressIdMap.get(
                accountAddrWallerAddMap[walletAddress]
              ),
              userId: id,
              organizationId: orgAccount.organizationId,
              isActive: true,
            });
          }
          await userAccountOrganizationRepository.bulkCreate(userAccountOrgArr);
        })();
      });
    };

    return {
      bulkCreateAccount,
    };
  }
);
