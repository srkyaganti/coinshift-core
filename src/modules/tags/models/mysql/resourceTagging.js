module.exports = (sequelize, DataTypes) => {
  const ResourceTag = sequelize.define(
    'resource_tag',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      resourceId: {
        type: DataTypes.UUID,
        unique: 'resource_id_resource_type_tag',
        allowNull: false,
      },
      resourceType: {
        type: DataTypes.STRING,
        unique: 'resource_id_resource_type_tag',
        allowNull: false,
      },
      tag: {
        type: DataTypes.STRING,
        unique: 'resource_id_resource_type_tag',
        allowNull: false,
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

  return ResourceTag;
};
