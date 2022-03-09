module.exports = (sequelize, DataTypes) => {
  const Account = sequelize.define(
    'account',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      accountAddress: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      transactionHash: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      networkType: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'evm',
      },
      networkId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      threshold: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      source: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      platform: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'GNOSISV1.3.0',
      },
      isImported: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
      },
      nonce: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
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
      indexes: [{ fields: ['transaction_hash'] }],
    }
  );

  return Account;
};
