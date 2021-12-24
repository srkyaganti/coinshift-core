const { v4: uuidv4 } = require('uuid');
module.exports = () => {
  const getUUID = () => {
    return uuidv4();
  };
  return {
    getUUID,
  };
};
