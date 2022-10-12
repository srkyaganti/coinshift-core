const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('v1MigrationRepository', ({ sequelize, constants: { V1_MIGRATION } }) => {
  const v1MigrationModel = sequelize.v1_migration;

  const create = (data) => v1MigrationModel.create(data);

  const bulkCreate = (data) => v1MigrationModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAll = (attributesArr, filters) =>
    v1MigrationModel.findAll({
      attributes: attributesArr,
      where: filters,
    });

  const findBy = (attributesArr, search) =>
    v1MigrationModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const updateBy = (data, whereClause) =>
    v1MigrationModel.update(data, {
      where: whereClause,
    });

  const updateByWithHook = (data, whereClause) =>
    v1MigrationModel.update(data, {
      where: whereClause,
      individualHooks: true,
    });

  const getMigrationStatus = (attributesArr, search) =>
    v1MigrationModel.findOne({
      attributes: attributesArr,
      where: search,
      order: [['created_at', 'desc']],
      group: ['organisation_id', 'account_id'],
    });

  const getFailedJobs = () =>
    v1MigrationModel.findAll({
      where: { [Op.or]: [{ transactionMigration: 'FAILED' }, { contactMigration: 'FAILED' }] },
      group: ['organisation_id', 'account_id'],
      having: { $retryCount$: { [Op.lt]: V1_MIGRATION.RETRY_COUNT } },
      limit: 20,
    });

  return {
    create,
    bulkCreate,
    findBy,
    findAll,
    updateBy,
    getMigrationStatus,
    updateByWithHook,
    getFailedJobs,
  };
});
