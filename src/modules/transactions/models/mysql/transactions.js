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
      transactionHash: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      origin: {
        type: DataTypes.ENUM,
        values: ['GNOSIS_API', 'MULTISAFE_CORE', 'COINSHIFT_CORE'],
        allowNull: false,
      },
      operations: {
        type: DataTypes.JSON,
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
        values: ['CREATED', 'SUBMITTED', 'SUCCESSFUL', 'FAILED'],
        allowNull: false,
      },
      notes: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      labels: {
        type: DataTypes.STRING, // need to be removed, define in tag module
        allowNull: true,
      },
      executionDate: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      submissionDate: {
        type: DataTypes.DATE, // date for submission the transaction
        allowNull: true,
      },
      web3Data: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      updatedBy: {
        type: DataTypes.UUID,
        allowNull: false,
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

  return Transactions;
};
