module.exports = (sequelize, DataTypes) => {
  const RoleMaster = sequelize.define(
    'role_master',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      role: {
        type: DataTypes.STRING,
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

  RoleMaster.associate = function (models) {
    RoleMaster.hasMany(models.role_resource_permission, {
      sourceKey: 'id',
    });
  };

  return RoleMaster;
};
