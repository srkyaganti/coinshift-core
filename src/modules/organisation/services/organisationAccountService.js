const { define } = require('src/containerHelper');

module.exports = define(
  'organisationAccountService',
  ({ organisationAccountRepository, accountRepository, CustomError, constants: { RUNTIME_ERROR, GAS_PREFERENCES }, logger }) => {
    const createOrganisationAccount = async (data) => {
      let { accountId } = data;
      const { organisationId, accountAddress } = data;
      const organisationAccountObj = {
        organisationId,
      };
      if (!accountId) {
        const account = await accountRepository.findBy(['id'], { accountAddress });
        accountId = account.id;
      }
      organisationAccountObj.accountId = accountId;
      const organisation = await organisationAccountRepository.create(organisationAccountObj);
      return organisation;
    };

    const findOrganizationAccount = async (attributes, search) =>
      organisationAccountRepository.findBy(attributes, search);

    const updateOrganisationAccount = async (data) => {
      const { accountId, organisationId } = data;
      const organisationAccount = await findOrganizationAccount(['id'], { accountId, organisationId });
      if (organisationAccount) {
        organisationAccountRepository.update(data, organisationAccount.id);
      }
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organisation Account not found');
    };

    const createOrUpdateOrganisationAccount = async (data) => {
      const { accountId, organisationId } = data;
      const organisationAccount = await findOrganizationAccount(['id'], { accountId, organisationId });
      if (organisationAccount) {
        await organisationAccountRepository.update(data, organisationAccount.id);
        return organisationAccount;
      } else {
        const organisationAccountObj = {
          organisationId,
          accountId,
          isActive: true
        };
        return organisationAccountRepository.create(organisationAccountObj);
      }
    };

    return {
      updateOrganisationAccount,
      createOrganisationAccount,
      findOrganizationAccount,
      createOrUpdateOrganisationAccount
    };
  }
);
