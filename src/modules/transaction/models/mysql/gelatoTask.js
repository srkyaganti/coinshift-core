module.exports = (sequelize, DataTypes) => {
  const GelatoTask = sequelize.define(
    'gelato_task',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      sender: { type: DataTypes.UUID, allowNull: false, unique: 'unique_task_idx' },
      tokenAddress: { type: DataTypes.STRING, allowNull: true, unique: 'unique_task_idx' },
      taskId: { type: DataTypes.STRING, allowNull: true, unique: 'unique_task_idx' },
      isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  return GelatoTask;
};
