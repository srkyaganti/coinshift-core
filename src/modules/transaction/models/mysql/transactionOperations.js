module.exports = (sequelize, DataTypes) => {
  const operationTypes = [
    'TRANSFER',
    // owner management
    'ADD_OWNER',
    'ADD_OWNER_WITH_THRESHOLD',
    'REMOVE_OWNER',
    'REPLACE_OWNER',
    'CHANGE_THRESHOLD',
    // superfluid
    'SUPERFLUID_START_STREAM',
    'SUPERFLUID_STOP_STREAM',
    'SUPERFLUID_UPGRADE_TOKEN',
    'SUPERFLUID_DOWNGRADE_TOKEN',
  ];

  const TransactionOperation = sequelize.define(
    'transaction_operation',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      transactionId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      type: {
        type: DataTypes.ENUM,
        values: operationTypes,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false,
      },
      groupId: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      fiatValue: {
        type: DataTypes.DECIMAL(10, 6),
        allowNull: true,
      },
      fiatBalance: {
        type: DataTypes.DECIMAL(10, 6),
        allowNull: true,
      },
      details: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  TransactionOperation.associate = function (models) {
    TransactionOperation.belongsTo(models.transaction, {
      foreignKey: 'transactionId',
    });
  };

  return TransactionOperation;
};
