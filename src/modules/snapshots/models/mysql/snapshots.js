module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'snapshots',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      entityType: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      entityId: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      snapshot: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      requestedBy: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );
