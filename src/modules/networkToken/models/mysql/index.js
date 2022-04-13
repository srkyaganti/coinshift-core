module.exports = (sequelize, DataTypes) => {
  const NetworkToken = sequelize.define(
    'network_token',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      networkType: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      networkId: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: 'network_token_address',
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      symbol: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      address: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: 'network_token_address',
      },
      source: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      sourceId: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      priceSource: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      priceSourceId: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      logoUrl: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      decimal: {
        type: DataTypes.INTEGER,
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
  return NetworkToken;
};
