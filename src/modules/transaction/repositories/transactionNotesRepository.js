const { define } = require('src/containerHelper');

module.exports = define('transactionNotesRepository', ({ sequelize, constants: { TRANSACTION } }) => {
  const transactionNotesModel = sequelize.transaction_note;

  const create = async (data) => transactionNotesModel.create(data);

  const findAllBy = async (attributesArr, search) => transactionNotesModel.findAll({ attributes: attributesArr, where: search });

  const findBy = async (attributesArr, search) => transactionNotesModel.findOne({ attributes: attributesArr, where: search });

  const findAndCountAll = async (attributesArr, search, orderBy) =>
    transactionNotesModel.findAndCountAll({ attributes: attributesArr, where: search, order: [[orderBy, 'DESC']] });

  const update = async (data, whereClause) => transactionNotesModel.update(data, { where: whereClause });

  const destroy = async ({ where }) => transactionNotesModel.destroy({ where });

  return {
    create,
    findAllBy,
    update,
    findBy,
    findAndCountAll,
    destroy,
  };
});
