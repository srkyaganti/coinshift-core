"use strict";

module.exports = (sequelize, DataTypes) => {
  const Account = sequelize.define(
    "account",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: true
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      accountAddress: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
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

  return Account;
};
