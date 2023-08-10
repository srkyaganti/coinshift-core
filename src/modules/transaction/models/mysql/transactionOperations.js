module.exports = (sequelize, DataTypes) => {
  const operationTypes = [
    'ERC20_OUTGOING',
    'ERC20_INCOMING',
    'ERC20_OUTGOING_DELEGATE',
    'ERC20_APPROVE',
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
    'SUPER_TOKEN_OUTGOING_STREAM',
    'SUPER_TOKEN_INCOMING_STREAM',
    'SUPER_TOKEN_STOP_STREAM',
    'SUPER_TOKEN_UPDATE_STREAM',
    // WalletConnect
    'PERSONAL_SIGN',
    'ETH_SEND_TRANSACTION',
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
      transactionOperationId: {
        type: DataTypes.STRING,
        allowNull: true,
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
      details: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      metaInfo: {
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
    TransactionOperation.hasOne(models.stream_payout, {
      sourceKey: 'id',
    });
    TransactionOperation.hasMany(models.transaction_operation_metadata, {
      sourceKey: 'id',
    });
  };

  return TransactionOperation;
};
