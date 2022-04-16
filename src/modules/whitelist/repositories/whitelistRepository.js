const { define } = require('src/containerHelper');

module.exports = define('whitelistRepository', ({ sequelize }) => {
  const whitelistModel = sequelize.whitelist;

  const create = (data) => whitelistModel.create(data);

  const findAllBy = (attributes, search) => whitelistModel.findAll({ attributes, where: search });

  const findBy = (attributes, search) => whitelistModel.findOne({ attributes, where: search });

  const update = (data, walletAddress) => whitelistModel.update(data, { where: { address: walletAddress } });

  return {
    create,
    findAllBy,
    findBy,
    update,
  };
});
