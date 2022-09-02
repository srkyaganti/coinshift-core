module.exports = (sequelize, DataTypes) => {
  const ReferralAffiliate = sequelize.define(
    'referral_affiliate',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      affiliate: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
    }
  );

  ReferralAffiliate.associate = function (models) {
    ReferralAffiliate.hasMany(models.referrals, {
      foreignKey: 'affiliateId',
    });
  };

  return ReferralAffiliate;
};
