module.exports = (sequelize, DataTypes) => {
  const UserAccountOrganization = sequelize.define(
    'user_account_organisation',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      userOrganisationId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_user_account_organisation',
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_account_organisation',
      },
      isSigner: {
        type: DataTypes.BOOLEAN,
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
    UserAccountOrganization.belongsTo(models.user_organisation, {
      foreignKey: 'userOrganisationId',
    });
    UserAccountOrganization.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
  };
  return UserAccountOrganization;
};
