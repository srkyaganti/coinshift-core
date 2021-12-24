const fs = require('fs');
const path = require('path');

module.exports = () => {
  // const readFileSync = (dirName, fileName) => {};

  const readDirSync = (dirArr) => fs.readdirSync(dirArr);

  const join = (dirArr) => path.join(...dirArr);

  const exist = (_path) => fs.existsSync(_path);

  return {
    readDirSync,
    join,
    exist,
  };
};
