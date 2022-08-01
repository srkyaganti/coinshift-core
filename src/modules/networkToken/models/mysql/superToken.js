module.exports = (sequelize, DataTypes) => {
  const SuperToken = sequelize.define(
    'super_token',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      networkTokenId: {
        type: DataTypes.UUID,
        unique: 'unique_idx',
        allowNull: false,
      },
      address: {
        type: DataTypes.STRING,
        unique: 'unique_idx',
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      symbol: {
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
        allowNull: false,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  SuperToken.associate = function (models) {
    SuperToken.belongsTo(models.network_token, {
      foreignKey: 'networkTokenId',
    });
  };

  return SuperToken;
};
