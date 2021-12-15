"use strict";

module.exports = (sequelize, DataTypes) => {
  const Safe = sequelize.define(
    "safe",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      safeAddress: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      networkId: {
        type: DataTypes.INTEGER,
      },
      isActive: {
        type: DataTypes.STRING,
        defaultValue: 0,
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

  return Safe;
};
