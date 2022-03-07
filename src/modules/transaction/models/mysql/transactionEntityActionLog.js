module.exports = (sequelize, DataTypes) => {
  const transactionEntityActionLog = sequelize.define(
    'transaction_entity_action_log',
    {
      entityId: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
      entityType: { type: DataTypes.STRING, allowNull: false },
      action: { type: DataTypes.STRING, allowNull: false },
      callData: { type: DataTypes.JSON, allowNull: false },
      status: { type: DataTypes.STRING, allowNull: false }, // CREATE, EXECUTE, COMPLETE
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  return transactionEntityActionLog;
};
