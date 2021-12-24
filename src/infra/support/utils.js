const { v4: uuidv4 } = require('uuid');

module.exports = () => {
  const getUUID = () => uuidv4();
  return {
    getUUID,
  };
};
