module.exports = (sequelize, DataTypes) => {
  const RoleResource = sequelize.define(
    'role_resource',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      roleId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'role_resource_action',
      },
      resourceActionId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'role_resource_action',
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

  RoleResource.associate = function (models) {
    RoleResource.belongsTo(models.resource_action, { sourceKey: 'resourceActionId' });
    RoleResource.belongsTo(models.role_master, { sourceKey: 'roleId' });
  };

  return RoleResource;
};
