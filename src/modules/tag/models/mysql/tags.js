module.exports = (sequelize, DataTypes) => {
  const Tag = sequelize.define(
    'tag',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      alias: {
        type: DataTypes.STRING,
        unique: 'tag_organisation_entity_type',
        allowNull: false,
      },
      organisationId: {
        type: DataTypes.STRING,
        unique: 'tag_organisation_entity_type',
        allowNull: false,
      },
      entityType: {
        type: DataTypes.STRING,
        unique: 'tag_organisation_entity_type',
        allowNull: false,
      },
      colorCode: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: true,
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      updatedBy: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  Tag.associate = function (models) {
    Tag.belongsTo(models.user, {
      foreignKey: 'createdBy',
    });
  };
  return Tag;
};
