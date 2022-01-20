module.exports = (sequelize, DataTypes) => {
  const UserAccountOrganization = sequelize.define(
    'user_account_organization',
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
        unique: 'unique_user_account_organization',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_account_organization',
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_account_organization',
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

  UserAccountOrganization.associate = function (models) {
    UserAccountOrganization.belongsTo(models.organization, {
      foreignKey: 'organizationId',
    });
    UserAccountOrganization.belongsTo(models.user, {
      foreignKey: 'userId',
    });
    UserAccountOrganization.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
  };
  return UserAccountOrganization;
};
