module.exports = (sequelize, DataTypes) => {
  const Transactions = sequelize.define(
    'transactions',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      operations: {
        types: DataTypes.JSON,
        allowNull: false,
      },
      origin: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      transactionHash: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      executionStatus: {
        type: DataTypes.ENUM,
        values: ['created', 'submitted', 'successful', 'failed'],
        allowNull: true,
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      labels: {
        type: DataTypes.STRING,
        allowNull: true,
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
    }
  );

  Transactions.associate = function (models) {
    Transactions.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
  };

  Transactions.bulkCreate;

  return Transactions;
};
