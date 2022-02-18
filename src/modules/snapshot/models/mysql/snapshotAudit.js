module.exports = (sequelize, DataTypes) => {
  const SnapshotAudits = sequelize.define(
    'snapshot_audits',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      snapshotId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING,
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

  SnapshotAudits.associate = function (models) {
    SnapshotAudits.belongsTo(models.snapshots, {
      foreignKey: 'snapshotId',
    });
  };

  return SnapshotAudits;
};
