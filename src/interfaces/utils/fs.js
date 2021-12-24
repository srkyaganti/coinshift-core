const fs = require('fs');
const path = require('path');

module.exports = () => {
  const readFileSync = (dirName, fileName) => {};

  const readDirSync = (dirArr) => fs.readdirSync(dirArr);

  const join = (dirArr) => path.join(...dirArr);

  const exist = (path) => fs.existsSync(path);

  return {
    readFileSync,
    readDirSync,
    join,
    exist,
  };
};
