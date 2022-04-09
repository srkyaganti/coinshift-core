module.exports = (sequelize, DataTypes) => {
  const AccountTokenBalance = sequelize.define(
    'account_token_balance',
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
        unique: 'account_network_token',
      },
      networkTokenId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'account_network_token',
      },
      balance: {
        type: DataTypes.DECIMAL(18, 4),
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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

  AccountTokenBalance.associate = function (models) {
    AccountTokenBalance.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
    AccountTokenBalance.belongsTo(models.network_token, {
      foreignKey: 'networkTokenId',
    });
  };

  return AccountTokenBalance;
};
