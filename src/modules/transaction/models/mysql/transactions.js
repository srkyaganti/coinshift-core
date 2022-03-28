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
      accountId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      organisationId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      transactionHash: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      origin: {
        type: DataTypes.ENUM,
        values: ['GNOSIS_API', 'MULTISAFE_CORE', 'COINSHIFT_CORE', 'ZAPPER'],
        allowNull: false,
      },
      executionPlatform: {
        type: DataTypes.ENUM,
        values: ['GNOSIS_V1.3.0', 'GNOSIS'],
        allowNull: false,
      },
      direction: {
        type: DataTypes.ENUM,
        values: ['INCOMING', 'OUTGOING'],
        allowNull: false,
      },
      executionStatus: {
        type: DataTypes.ENUM,
        values: ['CREATED', 'SUBMITTED', 'SUCCESSFUL', 'FAILED', 'NOT_EXECUTABLE'],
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
        allowNull: false,
      },
      signingData: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      updatedBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      feMetaData: {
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

  Transaction.associate = function (models) {
    Transaction.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
    Transaction.belongsTo(models.organisation, {
      foreignKey: 'organisationId',
    });
    Transaction.hasMany(models.transaction_user_action, {
      sourceKey: 'id',
    });
    Transaction.hasMany(models.transaction_operation, {
      sourceKey: 'id',
    });
  };

  return Transaction;
};
