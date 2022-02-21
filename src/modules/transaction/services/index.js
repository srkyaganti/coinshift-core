const { define } = require('src/containerHelper');

module.exports = define(
  'transactionsService',
  ({
    accountService,
    transactionUserService,
    userOrganizationService,
    userAccountOrganizationService,
    transactionOperationService,
    transactionRepository,
    transactionDecorator: { transaction },
  }) => {
    const createTransaction = async (data) => {
      const {
        user: {
          id: userId,
          walletAddress,
          organization: { id: organizationId },
        },
        body: {
          accountId,
          origin,
          transactionType,
          transactionBody: { to, balance, tokenAddress },
        },
      } = data;
      const accountDetails = await accountService.findAccountByAccountId(accountId);
      const transactionPayload = {
        accountId,
        origin,
        executionPlatform: 'GNOSIS',
        direction: 'OUTGOING',
        executionStatus: 'CREATED',
        web3Data: { from: accountDetails.accountAddress, to, balance, tokenAddress },
      };

      // signer pre-approved
      const userOrg = await userOrganizationService.findUserOrgByUserIdOrgId(userId, organizationId);
      const userOrgAccount = await userAccountOrganizationService.findOrgAccountByUserOrgIdAccountId(userOrg?.id, accountId);
      const isSigner = userOrgAccount?.isSigner;

      await transaction(async () => {
        const transactionInstance = await transactionRepository.create(transactionPayload);
        const transactionId = transactionInstance?.id;
        if (isSigner) {
          await transactionUserService.createTransactionUser({ transactionId, userId, signingAddress: walletAddress, action: 'APPROVE' });
        }
        await transactionOperationService.createTransactionOperation({ transactionId, type: transactionType });
      })();
    };

    const captureTransactionHash = async (data) => {
      const accountDetails = await accountService.findAccountByAccountId(data.accountId);
      if (accountDetails) {
        await transactionRepository.update(
          {
            transactionHash: data.transactionHash,
          },
          { id: data.transactionId }
        );
      }
    };

    return { createTransaction, captureTransactionHash };
  }
);
