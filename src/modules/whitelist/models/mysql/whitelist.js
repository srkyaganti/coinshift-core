module.exports = (sequelize, DataTypes) => {
  const Whitelist = sequelize.define(
    'whitelist',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      address: { type: DataTypes.STRING, allowNull: false, unique: true },
      email: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
      socialHandlers: { type: DataTypes.JSON, allowNull: true },
      status: { type: DataTypes.ENUM, values: ['PENDING', 'APPROVED'], allowNull: false, defaultValue: 'PENDING' },
      createdBy: { type: DataTypes.UUID, allowNull: true },
      updatedBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );
  return Whitelist;
};
