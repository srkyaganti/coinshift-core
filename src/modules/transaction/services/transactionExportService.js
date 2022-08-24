const { define } = require('src/containerHelper');
const _ = require('lodash');
const { Op } = require('sequelize');

module.exports = define(
  'transactionExportService',
  ({ organisationAccountRepository, accountRepository, logger, contactService, constants: { ACCOUNT }, sequelize: { sequelize } }) => {
    const getTransactionsReportFilter = async (data, user) => {
      const { id: organisationId } = user.organisation;

      const accountIds = (await organisationAccountRepository.findAllBy(['accountId'], { organisationId, isActive: true }))
        .map((e) => e.get({ plain: true }))
        .map((e) => e.accountId);

      let { accountAddresses: filteredAccountIds } = data;

      if (filteredAccountIds) {
        const orClauseAccount = [];
        for (const filteredAccountId of filteredAccountIds) {
          const [networkId, accountAddress] = filteredAccountId.split('_');
          orClauseAccount.push({ network_id: networkId, account_address: accountAddress });
        }

        const accounts = await accountRepository.findAllBy(['id'], { [Op.or]: orClauseAccount });
        filteredAccountIds = accounts.map((account) => account.id);
      }

      const accounts = (await accountRepository.findAllBy(['id', 'name', 'accountAddress', 'networkId'], { isActive: true, id: accountIds })).map(
        (e) => e.get({ plain: true })
      );

      const accountsData = accounts.map(({ id: accountId, name, accountAddress, networkId }) => ({
        id: `ACCOUNT_${accountId}`,
        type: 'ACCOUNT',
        name: name ?? ACCOUNT.NAME,
        address: accountAddress,
        networkIds: [networkId],
      }));

      const contacts = (await contactService.getAllContactsByOrgId({ organisationId, searchParams: {} })).rows;
      const contactsData = contacts.map(({ id: contactId, name, address, networkId }) => ({
        id: `CONTACT_${contactId}`,
        type: 'CONTACT',
        name: name ?? undefined,
        address,
        networkIds: networkId ? [networkId] : undefined,
      }));

      let getAccountsByOrgIdQuery;

      if (filteredAccountIds) {
        getAccountsByOrgIdQuery = `SELECT account_id FROM user_account_organisation as uao inner join user_organisation as uo WHERE uo.organisation_id = '${organisationId}' and uao.account_id in ("${filteredAccountIds.join(
          '", "'
        )}") group by uao.account_id`;
      } else {
        getAccountsByOrgIdQuery = `SELECT account_id FROM user_account_organisation as uao inner join user_organisation as uo WHERE uo.organisation_id = '${organisationId}' and uao.account_id in ("${accountIds.join(
          '", "'
        )}") group by uao.account_id`;
      }

      const getAccountDetailsQuery = `SELECT id, account_address, network_id FROM account WHERE id IN (${getAccountsByOrgIdQuery})`;
      const accountDetails = await sequelize.query(getAccountDetailsQuery, { type: sequelize.QueryTypes.SELECT });

      const getTransactionTagsQuery = `select t.name,t.id from entity_tag as et inner join tag as t on t.id = et.tag_id where t.organisation_id = '${organisationId}' and et.entity_id in (select id from transaction where account_id in (select id from account where id in (${getAccountsByOrgIdQuery}))) group by t.id`;
      const tagsDetails = await sequelize.query(getTransactionTagsQuery, { type: sequelize.QueryTypes.SELECT });
      const tagsData = tagsDetails.map(({ id, name }) => ({
        id,
        name,
      }));

      const networkGroupedAccounts = _.groupBy(accountDetails, (e) => e.network_id);

      const tokenDetails = Object.fromEntries(
        await Promise.all(
          Object.entries(networkGroupedAccounts).map(async ([networkId, networkAccounts]) => {
            const networkAccountIds = networkAccounts.map((e) => e.id).join("','");
            const getTransactionIdsForAccounts = `SELECT id FROM transaction WHERE account_id IN ('${networkAccountIds}')`;
            logger.info(`getTransactionIdsForAccounts: ${getTransactionIdsForAccounts}`);
            const getTransactionOperationDetails = `SELECT details FROM transaction_operation WHERE transaction_id IN (${getTransactionIdsForAccounts})`;
            logger.info(`getTransactionOperationDetails: ${getTransactionOperationDetails}`);

            const queryResponse = await sequelize.query(getTransactionOperationDetails, { type: sequelize.QueryTypes.SELECT });
            return [networkId, queryResponse];
          })
        )
      );

      const assetsDataWithDuplicates = Object.entries(tokenDetails)
        .map(([networkId, item]) =>
          item
            .filter((e) => e.details && e.details.token && e.details.token.symbol !== '')
            .map((e) => e.details)
            .map((e) => e.token)
            .map(({ address, symbol, logoUrl }) => ({
              id: `${networkId}_${address}`,
              type: 'ERC_20',
              name: symbol, // TODO: get name from all tokens
              symbol,
              logoUrl,
              networkId,
              address,
            }))
        )
        .flat(1);

      const assetsData = _.uniqBy(assetsDataWithDuplicates, 'id');

      const toFromList = [];
      const tagsList = [];
      const assetsList = [];
      toFromList.push(...accountsData, ...contactsData);
      tagsList.push(...tagsData);
      assetsList.push(...assetsData);

      return {
        to: toFromList,
        from: toFromList,
        tags: tagsList,
        assets: assetsList,
      };
    };

    return { getTransactionsReportFilter };
  }
);
