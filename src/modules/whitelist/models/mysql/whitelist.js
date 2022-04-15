module.exports = (sequelize, DataTypes) => {
  const Whitelist = sequelize.define(
    'whitelist',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      address: { type: DataTypes.STRING, allowNull: false, unique: true },
      status: { type: DataTypes.ENUM, values: ['PENDING', 'CREATED'], allowNull: false, defaultValue: 'PENDING' },
      createdBy: { type: DataTypes.UUID, allowNull: true },
      updatedBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );
  return Whitelist;
};
