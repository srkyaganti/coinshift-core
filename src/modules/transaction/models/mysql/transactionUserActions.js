module.exports = (sequelize, DataTypes) => {
  const TransactionUserActions = sequelize.define(
    'transaction_user_actions',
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
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      signingAddress: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      signature: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      callData: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      action: {
        type: DataTypes.ENUM,
        values: ['APPROVE', 'REJECT', 'APPROVE_EXECUTE', 'REJECT_EXECUTE'],
        allowNull: false,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  TransactionUserActions.associate = function (models) {
    TransactionUserActions.belongsTo(models.transactions, {
      foreignKey: 'transactionId',
    });

    TransactionUserActions.belongsTo(models.user, {
      foreignKey: 'userId',
    });
  };

  return TransactionUserActions;
};
