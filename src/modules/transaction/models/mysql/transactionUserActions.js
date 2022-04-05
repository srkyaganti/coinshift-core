module.exports = (sequelize, DataTypes) => {
  const TransactionUserAction = sequelize.define(
    'transaction_user_action',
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
        unique: 'transaction_user_action',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'transaction_user_action',
      },
      signingAddress: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      isSigner: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
      },
      signature: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      signinStrategy: {
        type: DataTypes.ENUM,
        values: ['EIP_712', 'ECDSA', 'AUTO_APPROVED'],
        allowNull: true,
      },
      action: {
        type: DataTypes.ENUM,
        values: ['APPROVE', 'REJECT', 'APPROVE_EXECUTE', 'REJECT_EXECUTE', 'PROPPSAL_APPROVE', 'PROPOSAL_REJECT'],
        allowNull: false,
        unique: 'transaction_user_action',
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  TransactionUserAction.associate = function (models) {
    TransactionUserAction.belongsTo(models.transaction, {
      foreignKey: 'transactionId',
    });

    TransactionUserAction.belongsTo(models.user, {
      foreignKey: 'userId',
    });
  };

  return TransactionUserAction;
};
