module.exports = (sequelize, DataTypes) => {
  const OrganizationNetworkTokens = sequelize.define(
    'organisation_network_token',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      networkTokenId: {
        type: DataTypes.UUID,
        unique: 'organisation_token',
        allowNull: false,
      },
      organisationId: {
        type: DataTypes.UUID,
        unique: 'organisation_token',
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: false,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  OrganizationNetworkTokens.associate = function (models) {
    OrganizationNetworkTokens.belongsTo(models.network_token, {
      foreignKey: 'networkTokenId',
    });
  };

  return OrganizationNetworkTokens;
};
