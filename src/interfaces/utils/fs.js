const fs = require('fs');
const path = require('path');

module.exports = () => {
  const readFileSync = (dirName, fileName) => {};

  const readDirSync = (dirArr) => {
    return fs.readdirSync(dirArr);
  };

  const join = (dirArr) => {
    return path.join(...dirArr);
  };

  const exist = (path) => {
    return fs.existsSync(path);
  };

  return {
    readFileSync,
    readDirSync,
    join,
    exist,
  };
};
