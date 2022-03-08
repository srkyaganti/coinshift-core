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
      tag: {
        type: DataTypes.STRING,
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

  return EntityTag;
};
