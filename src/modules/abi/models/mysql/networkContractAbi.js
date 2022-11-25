module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'network_contract_abi',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      networkId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: 'unique_network_contract_abi',
      },
      contractAddress: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: 'unique_network_contract_abi',
      },
      abiId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: 'unique_network_contract_abi',
      },
      contractName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
      indexes: [{ fields: ['network_id', 'contract_address'] }],
    }
  );
