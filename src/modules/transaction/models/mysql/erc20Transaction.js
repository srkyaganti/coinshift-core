const { ERC20_OPERATION_TYPE } = require('src/constants');

module.exports = (sequelize, DataTypes) => {
  const operationTypes = Object.values(ERC20_OPERATION_TYPE);
  // noinspection UnnecessaryLocalVariableJS
  const Erc20Transaction = sequelize.define(
    'erc20_transaction',
    {
      transactionOperationId: {
        type: DataTypes.UUID,
        primaryKey: true,
        allowNull: false,
      },
      transactionId: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      networkId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      type: {
        type: DataTypes.ENUM,
        values: operationTypes,
        allowNull: false,
      },
      sourceAccountAddress: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      to: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      from: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL(12, 8),
        allowNull: false,
      },
      fiatBalance: {
        type: DataTypes.DECIMAL(12, 4),
        allowNull: false,
      },
      fiatConversion: {
        type: DataTypes.DECIMAL(12, 4),
        allowNull: false,
      },
      tokenAddress: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      tokenSymbol: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      tokenLogoURL: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      timestamp: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  Erc20Transaction.associate = function (models) {
    Erc20Transaction.belongsTo(models.transaction, {
      foreignKey: 'transactionId',
    });
    Erc20Transaction.belongsTo(models.transaction_operation, {
      foreignKey: 'transactionOperationId',
    });
  };

  return Erc20Transaction;
};
