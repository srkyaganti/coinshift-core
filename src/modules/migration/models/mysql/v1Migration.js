module.exports = (sequelize, DataTypes, container) => {
  const v1Migration = sequelize.define(
    'v1_migration',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organisationId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'organisation_account',
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'organisation_account',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      signature: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      encryptionKey: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      migrationStatus: {
        type: DataTypes.ENUM,
        values: ['PENDING', 'STARTED', 'COMPLETED', 'FAILED'],
        allowNull: false,
        defaultValue: 'PENDING',
      },
      contactMigration: {
        type: DataTypes.ENUM,
        values: ['PENDING', 'STARTED', 'COMPLETED', 'FAILED'],
        allowNull: false,
        defaultValue: 'PENDING',
      },
      transactionMigration: {
        type: DataTypes.ENUM,
        values: ['PENDING', 'STARTED', 'COMPLETED', 'FAILED'],
        allowNull: false,
        defaultValue: 'PENDING',
      },
      retryCount: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      updatedBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
      hooks: {
        beforeUpdate: async (record) => {
          const { v1MigrationNotificationService } = container.cradle;
          if (record.dataValues.contactMigration === 'COMPLETED' && record.dataValues.transactionMigration === 'COMPLETED') {
            record.dataValues.migrationStatus = 'COMPLETED';
            // complete migration
            await v1MigrationNotificationService.migrationStatusNotification(record.dataValues);
            await v1MigrationNotificationService.migrationStatusNotificationSlack(record.dataValues);
          }
          if (record.dataValues.contactMigration === 'FAILED' || record.dataValues.transactionMigration === 'FAILED') {
            record.dataValues.migrationStatus = 'FAILED';
            record.dataValues.retryCount++;
            // failed migration
            await v1MigrationNotificationService.migrationStatusNotification(record.dataValues);
            await v1MigrationNotificationService.migrationStatusNotificationSlack(record.dataValues);
          }
          if (record.dataValues.contactMigration === 'STARTED' || record.dataValues.transactionMigration === 'STARTED') {
            record.dataValues.migrationStatus = 'STARTED';
          }
        },
      },
    }
  );
  return v1Migration;
};
