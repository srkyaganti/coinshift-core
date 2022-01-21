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
      userOrganizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_user_account_organization',
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_account_organization',
      },
      threshold: {
        type: DataTypes.NUMBER,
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

  UserAccountOrganization.associate = function (models) {
    UserAccountOrganization.belongsTo(models.user_organization, {
      foreignKey: 'userOrganizationId',
    });
    UserAccountOrganization.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
  };
  return UserAccountOrganization;
};
