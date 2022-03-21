const userSearch = {
  name: { where: 'name' },
  email: { where: 'email' },
  address: { where: 'walletAddress' },
  role: { where: '$user_organisations->role_master.role$' },
  organisationId: { where: '$user_organisations.organisation_id$' },
};

const contactSearch = {
  name: { where: 'name' },
  email: { where: 'email' },
  address: { where: 'address' },
  organisationId: { where: 'organisation_id' },
};

const transactionSearch = {
  accountId: { where: 'accountId' },
  organisationId: { where: '$user_account_organisations.organisationId$' },
};

module.exports = {
  // warning : make sure you check indexing before implementing search.
  userSearch,
  contactSearch,
  transactionSearch,
};
