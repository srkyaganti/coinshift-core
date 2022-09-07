module.exports = (sequelize, DataTypes) => {
  const UserReferralRelation = sequelize.define(
    'referral_user',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      referralId: {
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

  UserReferralRelation.associate = function (models) {
    UserReferralRelation.belongsTo(models.referral, { foreignKey: 'referralId' });
    UserReferralRelation.belongsTo(models.user, { foreignKey: 'userId' });
  };

  return UserReferralRelation;
};
