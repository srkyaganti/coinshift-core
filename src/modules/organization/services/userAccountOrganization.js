const { define } = require('src/containerHelper');

module.exports = define(
  'userAccountOrganizationService',
  ({
    transactionDecorator: { transaction },
    userService,
    userOrganizationService,
    userAccountOrganizationRepository,
    accountService,
  }) => {
    const bulkCreateAccount = async (data) => {
      const {
        body: { orgAccounts, networkId },
      } = data;
      // create accounts
      for (const orgAccount of orgAccounts) {
        const { organizationId, role, accounts } = orgAccount;
        for (const account of accounts) {
          const { accountAddress, owners } = account;
          let createdAccount = await accountService.bulkCreateAccounts([
            {
              networkId,
              accountAddress,
            },
          ]);
          createdAccount = createdAccount[0].get({ plain: true });
          const [
            userArr,
            walletAddresses,
            userWalletMap,
            userOrganizationArr,
            userAccountOrganizationArr,
          ] = [[], [], new Map(), [], []];
          for (const owner of owners) {
            walletAddresses.push(owner.walletAddress);
            userWalletMap.set(owner.walletAddress, owner);
          }
          const users = await userService.findUserByWalletAddresses(
            walletAddresses
          );
          users.forEach((user) => {
            userOrganizationArr.push({
              userId: user.id,
              organizationId,
              role,
              status: 'CREATED',
            });
          });
          for (const user of users) {
            if (userWalletMap.has(user.walletAddress)) {
              userWalletMap.delete(user.walletAddress);
            }
          }
          for (const [walletAddress, owner] of userWalletMap) {
            userArr.push({
              walletAddress,
              name: owner.name,
              user_additional_info: {
                isVerified: 0,
              },
            });
          }
          // Create or get users
          await transaction(async () => {
            const createdUsers = await userService.bulkCreateUsers(userArr);
            createdUsers.forEach((user) => {
              user = user.get({ plain: true });
              userOrganizationArr.push({
                userId: user.id,
                organizationId,
                role,
                status: 'CREATED',
              });
            });
            // Map users with organization
            const createdUserOrganizations =
              await userOrganizationService.bulkCreateUserOrganization(
                userOrganizationArr
              );
            // Map users with organizations and accounts
            for (let createdUserOrganization of createdUserOrganizations) {
              createdUserOrganization = createdUserOrganization.get({
                plain: true,
              });
              userAccountOrganizationArr.push({
                userOrganizationId: createdUserOrganization.id,
                accountId: createdAccount.id,
              });
            }
            await userAccountOrganizationRepository.bulkCreate(
              userAccountOrganizationArr
            );
          })();
        }
      }
    };

    return {
      bulkCreateAccount,
    };
  }
);
