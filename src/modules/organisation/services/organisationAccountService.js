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

    const findOrganizationAccount = async (search) =>
      organisationAccountRepository.findBy(['id', 'name', 'logo', 'type', 'slug', 'gasPreference'], search);

    const updateOrganisationAccount = async ({ organisationAccountId, body }) => organisationAccountRepository.update(body, organisationAccountId);

    return {
      updateOrganisationAccount,
      createOrganisationAccount,
      findOrganizationAccount,
    };
  }
);
