import { define } from 'src/containerHelper';
import _ from 'lodash';
module.exports = define('configMasterService', ({ configMasterRepository, utils }) => {
  const createConfig = async (configMasterEntity) => {
    const result = await configMasterRepository.createConfig(configMasterEntity);
    return result;
  };

  const getConfigByName = async (configName, schema = 'default') => {
    const res = await configMasterRepository.getConfig({
      name: configName,
      schema,
    });
    return utils.parseToJSON(res.value);
  };

  const getConfigById = async (id) => {
    const res = await configMasterRepository.getConfig({
      name: configName,
      schema,
    });
    return utils.parseToJSON(res.value);
  };
  return {
    createConfig,
    getConfigById,
    getConfigByName,
  };
});
