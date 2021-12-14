module.exports = function (sequelize, DataTypes) {
    const User = sequelize.define('users', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false
      },
      evmChainCompatibleAddress: {
        type: DataTypes.STRING,
        allowNull: false
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false
      },
      isVerified: {
        type: DataTypes.INTEGER,
        defaultValue: 0
      },
      isActive: {
        type: DataTypes.INTEGER,
        defaultValue: 0
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: false
      },
      updatedBy: {
        type: DataTypes.UUID,
        allowNull: true
      }
    }, {
      freezeTableName: true,
      timestamps: true,
      classMethods: {
        associate () {
          // associations can be defined here
        }
      }
    })
  
    return User
  }