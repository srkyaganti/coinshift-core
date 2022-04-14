module.exports = (sequelize, DataTypes) => {
  const Contact = sequelize.define(
    'contact',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      organisationId: { type: DataTypes.UUID, allowNull: false, unique: 'organisation_address' },
      name: { type: DataTypes.STRING },
      email: { type: DataTypes.STRING },
      address: { type: DataTypes.STRING, unique: 'organisation_address', allowNull: false },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      createdBy: { type: DataTypes.UUID, allowNull: true },
      updatedBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  Contact.associate = function (models) {
    Contact.hasMany(models.contact_network, {
      foreignKey: 'contact_id',
      sourceKey: 'id',
    });
  };

  return Contact;
};
