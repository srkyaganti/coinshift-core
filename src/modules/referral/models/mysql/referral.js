module.exports = (sequelize, DataTypes) => {
  const Referrals = sequelize.define(
    'referrals',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      referralCode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      signupLimit: {
        type: DataTypes.INTEGER,
        defaultValue: 20,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.INTEGER,
        defaultValue: 1,
        allowNull: false,
      },
      affiliateId: {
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

  Referrals.associate = function (models) {
    Referrals.belongsTo(models.referral_affiliate, {
      foreignKey: 'affiliateId',
    });
  };

  return Referrals;
};
