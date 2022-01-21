module.exports = (sequelize, DataTypes) => {
  const UserAdditionalInfo = sequelize.define(
    'user_additional_info',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      userId: {
        type: DataTypes.UUID,
      },
      isVerified: {
        type: DataTypes.TINYINT,
        defaultValue: 0,
      },
      isAuthenticated: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      title: {
        type: DataTypes.STRING,
      },
      funnel: {
        type: DataTypes.STRING, // ORGANIC, REFERRAL, PROGRAMME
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
  return UserAdditionalInfo;
};
