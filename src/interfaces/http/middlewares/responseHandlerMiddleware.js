module.exports =
  ({ utils }) =>
  (req, res, next) => {
    const sanitizedResponse = ({ response }) => {
      let formattedResponse = {};
      const keepFields = [];
      for (const field of req.resource.allowedFields) {
        if (field === '*') {
          break;
        } else if (field.startsWith('!')) {
          continue;
        } else {
          const fieldValue = utils.evalExprAndReturnVal(field, response);
          fieldValue && keepFields.push({ [field]: fieldValue });
        }
      }
      for (const field of keepFields) {
        for (const [fieldKey, fieldValue] of Object.entries(field)) {
          formattedResponse[fieldKey] = fieldValue;
        }
      }
      if (keepFields.length) {
        formattedResponse = utils.dotStringToObj(formattedResponse);
      }
      return { keepFields, formattedResponse };
    };

    const oldSend = res.send;
    res.send = function (data) {
      if (typeof data === 'string') {
        const responseData = JSON.parse(data);
        // for object
        if (utils.isInstanceOf(Object, responseData.data) && !utils.isInstanceOf(Array, responseData.data) && req.resource.allowedFields) {
          if (responseData.data) {
            const { keepFields, formattedResponse } = sanitizedResponse({ response: responseData.data });
            keepFields.length && (responseData.data = formattedResponse);
            data = responseData;
            res.send = oldSend; // set function back to avoid the 'double-send'
            return res.send(data);
          }
        }
        // for array of objects
        if (utils.isInstanceOf(Object, responseData.data) && utils.isInstanceOf(Array, responseData.data) && req.resource.allowedFields) {
          const formattedResponseArr = [];
          if (responseData.data) {
            for (const response of responseData.data) {
              const { keepFields, formattedResponse } = sanitizedResponse({ response });
              keepFields.length && formattedResponseArr.push(utils.dotStringToObj(formattedResponse));
            }
            formattedResponseArr.length && (responseData.data = formattedResponseArr);
          }
          data = responseData;
          res.send = oldSend; // set function back to avoid the 'double-send'
          return res.send(data);
        }
        res.send = oldSend; // set function back to avoid the 'double-send'
        return res.send(data);
      }
      res.send = oldSend;
      return res.send(data);
    };
    next();
  };
