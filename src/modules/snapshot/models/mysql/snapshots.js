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
        unique: 'entity_id_entity_type_status_snapshot_type_idx',
      },
      entityId: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: 'entity_id_entity_type_status_snapshot_type_idx',
      },
      status: {
        type: DataTypes.STRING, // ['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED']
        allowNull: false,
        unique: 'entity_id_entity_type_status_snapshot_type_idx',
      },
      snapshot: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      snapshotType: {
        type: DataTypes.STRING, // value (s3 / json)
        allowNull: false,
        unique: 'entity_id_entity_type_status_snapshot_type_idx',
      },
      requestedBy: {
        type: DataTypes.STRING,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );
