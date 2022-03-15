module.exports = (sequelize, DataTypes) => {
  const NotificationCategoryMaster = sequelize.define(
    'notification_category_master',
    {
      id: {
        type: DataTypes.TINYINT,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      categoryName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      recordStatus: {
        type: DataTypes.TINYINT,
        defaultValue: 1,
      },
    },
    {
      freezeTableName: true,
    }
  );
  NotificationCategoryMaster.associate = function (models) {};
  return NotificationCategoryMaster;
};
