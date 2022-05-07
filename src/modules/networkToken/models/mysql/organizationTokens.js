module.exports = (sequelize, DataTypes) => {
  const OrganizationNetworkTokens = sequelize.define(
    'organization_network_token',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      networkTokenId: {
        type: DataTypes.UUID,
        unique: 'network_token',
        allowNull: false,
      },
      organizationId: {
        type: DataTypes.UUID,
        unique: 'organisation',
        allowNull: false,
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
  return OrganizationNetworkTokens;
};
