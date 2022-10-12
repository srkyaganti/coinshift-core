module.exports = (sequelize, DataTypes) => {
  const TransactionOperationMetaData = sequelize.define(
    'transaction_operation_metadata',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      transactionOperationId: { type: DataTypes.UUID, allowNull: false, unique: 'unique_transaction_metadata' },
      metadata: { type: DataTypes.JSON, allowNull: false },
      organisationId: { type: DataTypes.UUID, allowNull: false, unique: 'unique_transaction_metadata' },
      createdBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  TransactionOperationMetaData.associate = function (models) {
    TransactionOperationMetaData.belongsTo(models.transaction_operation, {
      foreignKey: 'transactionOperationId',
    });
  };

  return TransactionOperationMetaData;
};
