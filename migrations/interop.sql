CREATE TABLE `network_contract_abi` (
  `id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `network_id` int NOT NULL,
  `contract_address` varchar(255) NOT NULL,
  `abi_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_network_contract_abi` (`network_id`,`contract_address`,`abi_id`),
  KEY `network_contract_abi_network_id_contract_address` (`network_id`,`contract_address`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE `coinshift_core`.`transaction` 
CHANGE COLUMN `direction` `direction` ENUM('INCOMING', 'OUTGOING', 'EXCHANGE', 'UNKNOWN') NOT NULL;

ALTER TABLE `coinshift_core`.`transaction` 
CHANGE COLUMN `origin` `origin` ENUM('GNOSIS_API', 'MULTISAFE_CORE', 'COINSHIFT_CORE', 'ZAPPER', 'SUPERFLUID', 'COINSHIFT_CORE_V1') NOT NULL ;
