module.exports = (sequelize, DataTypes) => {
  const StreamPayout = sequelize.define(
    'stream_payout',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      sender: { type: DataTypes.UUID, allowNull: false, unique: 'unique_stream_idx' },
      receiver: { type: DataTypes.STRING, allowNull: true, unique: 'unique_stream_idx' },
      tokenAddress: { type: DataTypes.STRING, allowNull: true, unique: 'unique_stream_idx' },
      transactionOperationId: { type: DataTypes.UUID, allowNull: false, unique: 'unique_stream_idx' },
      isActive: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: true },
      streamedAmount: { type: DataTypes.DECIMAL(15, 6), allowNull: true, defaultValue: 0 },
      currentStreamedAmount: { type: DataTypes.DECIMAL(15, 6), allowNull: true, defaultValue: 0 },
      startStreamTimeStamp: { type: DataTypes.DATE, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  StreamPayout.associate = function (models) {
    StreamPayout.belongsTo(models.transaction_operation, {
      foreignKey: 'transactionOperationId',
    });
  };

  return StreamPayout;
};
