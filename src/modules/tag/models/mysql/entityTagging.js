module.exports = (sequelize, DataTypes) => {
  const EntityTag = sequelize.define(
    'entity_tag',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      entityId: {
        type: DataTypes.UUID,
        unique: 'resource_id_resource_type_tag',
        allowNull: false,
      },
      entityType: {
        type: DataTypes.STRING,
        unique: 'resource_id_resource_type_tag',
        allowNull: false,
      },
      tagId: {
        type: DataTypes.UUID,
        unique: 'resource_id_resource_type_tag',
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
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

  EntityTag.associate = function (models) {
    EntityTag.belongsTo(models.tag, {
      foreignKey: 'tagId',
    });
    EntityTag.belongsTo(models.transaction, {
      foreignKey: 'entityId',
      constraints: false,
    });
    EntityTag.belongsTo(models.contact, {
      foreignKey: 'entityId',
      constraints: false,
    });
  };

  return EntityTag;
};
