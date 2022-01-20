module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'user_organization',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_user_organization',
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: 'unique_user_organization',
      },
      role: {
        type: DataTypes.STRING, // [ADMIN]
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING, // [CREATED, PENDING, ACCEPTED, REJECTED]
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

  User.associate = function (models) {
    User.belongsTo(models.organization, {
      foreignKey: 'organizationId',
    });
    User.belongsTo(models.user, {
      foreignKey: 'userId',
    });
  };
  return User;
};
