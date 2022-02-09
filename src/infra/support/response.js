const { assoc } = require('ramda');

module.exports = ({ config, utils }) => {
  const defaultResponse = (success = true) => ({
    success,
    version: config.version,
    date: new Date(),
  });

  const Success = (data) => assoc('data', data, defaultResponse(true));

  const Fail = (data) => assoc('error', data, defaultResponse(false));

  const sanitizedResponse = ({ allowedFields, response }) => {
    let formattedResponse = {};
    for (const field of allowedFields) {
      if (field === '*') {
        const strObj = utils.dotObjToString(response);
        for (const [fieldKey, fieldValue] of Object.entries(strObj)) {
          formattedResponse[fieldKey] = fieldValue;
        }
      } else if (field.startsWith('!') && !field.endsWith('*')) {
        delete formattedResponse[field.replace('!', '')];
      } else if (field.startsWith('!') && field.endsWith('*')) {
        const sanitizedField = field.replace('!', '').replace('*', '');
        for (const fieldKey of Object.keys(formattedResponse)) {
          if (fieldKey.startsWith(sanitizedField)) {
            delete formattedResponse[fieldKey];
          }
        }
      } else {
        const fieldValue = utils.evalExprAndReturnVal(field, response);
        fieldValue && (formattedResponse[field] = fieldValue);
      }
    }
    for (const [fieldKey, fieldValue] of Object.entries(formattedResponse)) {
      formattedResponse[fieldKey] = fieldValue;
    }
    if (Object.entries(formattedResponse).length) {
      formattedResponse = utils.dotStringToObj(formattedResponse);
    }
    return { formattedResponse };
  };

  return {
    Success,
    Fail,
    sanitizedResponse,
  };
};
