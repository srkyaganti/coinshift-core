module.exports = (sequelize, DataTypes) => {
  const UserOrganisation = sequelize.define(
    'user_organisation',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organisationId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_user_organisation',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_organisation',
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

  UserOrganisation.associate = function (models) {
    UserOrganisation.belongsTo(models.organisation, {
      foreignKey: 'organisationId',
    });
    UserOrganisation.belongsTo(models.user, {
      foreignKey: 'userId',
    });
    UserOrganisation.belongsTo(models.role_master, {
      foreignKey: 'roleId',
    });
    UserOrganisation.belongsTo(models.user, {
      as: 'created_by_user',
      foreignKey: 'createdBy',
    });
    UserOrganisation.hasMany(models.user_account_organisation, {
      sourceKey: 'id',
    });
  };
  return UserOrganisation;
};
