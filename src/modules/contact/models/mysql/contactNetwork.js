module.exports = (sequelize, DataTypes) => {
  const Contact = sequelize.define(
    'contact_network',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      contact_id: { type: DataTypes.STRING },
      network_id: { type: DataTypes.INTEGER },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      createdBy: { type: DataTypes.UUID, allowNull: true },
      updatedBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  return Contact;
};
