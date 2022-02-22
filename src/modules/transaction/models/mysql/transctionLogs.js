module.exports = (sequelize, DataTypes) => {
  const TransactionLogs = sequelize.define(
    'transaction_log',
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
      log: {
        type: DataTypes.JSON,
        allowNull: false,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  TransactionLogs.associate = function (models) {
    TransactionLogs.belongsTo(models.transaction, {
      foreignKey: 'transactionId',
    });
  };

  return TransactionLogs;
};
