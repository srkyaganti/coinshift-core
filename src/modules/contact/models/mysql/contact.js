module.exports = (sequelize, DataTypes) => {
  const Contact = sequelize.define(
    'contact',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      organizationId: { type: DataTypes.UUID, allowNull: false, unique: 'organization_address' },
      name: { type: DataTypes.STRING },
      email: { type: DataTypes.STRING },
      address: { type: DataTypes.STRING, unique: 'organization_address' },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      createdBy: { type: DataTypes.UUID, allowNull: true },
      updatedBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  return Contact;
};
