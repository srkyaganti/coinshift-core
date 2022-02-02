module.exports = (sequelize, DataTypes) => {
  const UserOrganization = sequelize.define(
    'user_organization',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_user_organization',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_organization',
      },
      roleId: {
        type: DataTypes.UUID, // [ADMIN, SAFE_OWNER]
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING, // [CREATED, PENDING, ACCEPTED, REJECTED]
        allowNull: true,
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

  UserOrganization.associate = function (models) {
    UserOrganization.belongsTo(models.organization, {
      foreignKey: 'organizationId',
    });
    UserOrganization.belongsTo(models.user, {
      foreignKey: 'userId',
    });
    UserOrganization.belongsTo(models.role_master, {
      foreignKey: 'roleId',
    });
    UserOrganization.hasMany(models.user_account_organization, {
      sourceKey: 'id',
    });
  };
  return UserOrganization;
};
