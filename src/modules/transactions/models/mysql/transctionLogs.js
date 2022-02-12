module.exports = (sequelize, DataTypes) => {
  const TransactionLogs = sequelize.define(
    'transactions_logs',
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
        type: DataTypes.STRING,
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
    TransactionLogs.belongsTo(models.transactions, {
      foreignKey: 'transactionId',
    });
  };

  return TransactionLogs;
};
