module.exports = (sequelize, DataTypes) => {
  const Referral = sequelize.define(
    'referral',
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

  Referral.associate = function (models) {
    Referral.belongsTo(models.referral_affiliate, {
      foreignKey: 'affiliateId',
    });

    Referral.hasMany(models.referral_user, { sourceKey: 'id' });
  };

  return Referral;
};
