module.exports = (sequelize, DataTypes) => {
  const Transaction = sequelize.define(
    'transaction',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organisationId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_account_id_transaction_hash_sub_transaction_id',
      },
      transactionHash: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: 'unique_account_id_transaction_hash_sub_transaction_id',
      },
      subTransactionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        unique: 'unique_account_id_transaction_hash_sub_transaction_id',
      },
      origin: {
        type: DataTypes.ENUM,
        values: ['GNOSIS_API', 'MULTISAFE_CORE', 'COINSHIFT_CORE', 'ZAPPER', 'SUPERFLUID', 'COINSHIFT_CORE_V1'],
        allowNull: false,
      },
      executionPlatform: {
        type: DataTypes.ENUM,
        values: ['GNOSIS_V1.3.0', 'GNOSIS'],
        allowNull: false,
      },
      direction: {
        type: DataTypes.ENUM,
        values: ['INCOMING', 'OUTGOING', 'EXCHANGE', 'UNKNOWN'],
        allowNull: false,
      },
      executionStatus: {
        type: DataTypes.ENUM,
        values: ['CREATED', 'SUBMITTED', 'SUCCESSFUL', 'FAILED', 'NOT_EXECUTABLE', 'REJECTED', 'PROPOSAL', 'DISCARD'],
        allowNull: false,
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      submissionDate: {
        type: DataTypes.DATE, // date for submitting the transaction
        allowNull: true,
      },
      transactionFee: {
        type: DataTypes.DECIMAL(12, 8),
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      signingData: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      proposedBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      proposedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      initiatedBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      initiatedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      executedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      executedMonth: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      executedYear: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      executedBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      submittedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      feMetaData: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      transactionType: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: false,
    }
  );

  Transaction.associate = function (models) {
    Transaction.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
    Transaction.hasMany(models.transaction_user_action, {
      sourceKey: 'id',
    });
    Transaction.hasMany(models.transaction_operation, {
      sourceKey: 'id',
    });
    Transaction.hasMany(models.transaction_hash_log, {
      sourceKey: 'id',
    });
    Transaction.hasMany(models.entity_tag, {
      foreignKey: 'entityId',
      constraints: false,
    });
  };

  return Transaction;
};
