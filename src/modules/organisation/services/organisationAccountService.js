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

    const findOrganizationAccount = async (attributes, search) => organisationAccountRepository.findBy(attributes, search);

    const updateOrganisationAccount = async (data) => {
      const { accountId, organisationId, name } = data;
      const organisationAccount = await findOrganizationAccount(['id'], { accountId, organisationId });
      if (organisationAccount) {
        const updateAccountObj = {
          name,
        };
        organisationAccountRepository.update(updateAccountObj, organisationAccount.id);
      }
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organisation Account not found');
    };

    const createOrUpdateOrganisationAccount = async (data) => {
      const { accountId, organisationId, name } = data;
      const organisationAccount = await findOrganizationAccount(['id', 'name'], { accountId, organisationId, isActive: true });
      if (organisationAccount) {
        const updateAccountObj = {
          name,
        };
        await organisationAccountRepository.update(updateAccountObj, organisationAccount.id);
        return organisationAccount;
      }
      const organisationAccountObj = {
        organisationId,
        accountId,
        name,
        isActive: true,
      };
      return organisationAccountRepository.create(organisationAccountObj);
    };

    return {
      updateOrganisationAccount,
      createOrganisationAccount,
      findOrganizationAccount,
      createOrUpdateOrganisationAccount,
    };
  }
);
