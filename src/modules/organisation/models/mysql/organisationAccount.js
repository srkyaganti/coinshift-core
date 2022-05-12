module.exports = (sequelize, DataTypes) => {
  const OrganisationAccount = sequelize.define(
    'organisation_account',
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
        unique: 'unique_organisation_account',
      },
      accountId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_organisation_account',
      },
      accountName: {
        type: DataTypes.STRING,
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

  OrganisationAccount.associate = function (models) {
    OrganisationAccount.belongsTo(models.account, {
      foreignKey: 'accountId',
    });
  };
  return OrganisationAccount;
};
