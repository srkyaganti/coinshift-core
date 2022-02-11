const { define } = require('src/containerHelper');

module.exports = define('accountTokenRepository', ({ sequelize }) => {
  const accountTokenModel = sequelize.account_token_balance;
  const networkTokenModel = sequelize.network_token;

  const create = (data) => accountTokenModel.create(data);

  const bulkCreate = (data) => accountTokenModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) =>
    accountTokenModel.findAll({
      attributes: attributesArr,
      where: search,
    });

  const findBy = (attributesArr, search) =>
    accountTokenModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const findAccountTokenInfoByAccountId = (accountIds) =>
    accountTokenModel.findAll({
      where: { accountId: accountIds },
      attributes: ['id', 'balance', 'accountId'],
      include: [
        {
          model: networkTokenModel,
          attributes: ['symbol', 'logoUrl', 'name', 'decimal', 'address', 'networkId'],
        },
      ],
    });

  const update = (data, accountId, networkTokenId) => accountTokenModel.update(data, { where: { accountId, networkTokenId } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findAccountTokenInfoByAccountId,
  };
});
