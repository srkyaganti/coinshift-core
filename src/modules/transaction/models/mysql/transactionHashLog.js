module.exports = (sequelize, DataTypes) => {
  const TransactionHashLog = sequelize.define(
    'transaction_hash_log',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      transactionId: { type: DataTypes.UUID, allowNull: false },
      transactionHash: { type: DataTypes.STRING, allowNull: true },
      transactionStatus: {
        type: DataTypes.ENUM,
        allowNull: false,
        values: ['SUBMITTED', 'ORIGINAL', 'RESUBMITTED', 'REPLACED'],
        defaultValue: 'SUBMITTED',
      },
      createdBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  TransactionHashLog.associate = function (models) {
    TransactionHashLog.belongsTo(models.transaction, {
      foreignKey: 'transactionId',
    });
  };

  return TransactionHashLog;
};
