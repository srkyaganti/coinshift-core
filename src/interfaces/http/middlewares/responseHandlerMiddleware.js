module.exports =
  ({ utils }) =>
  (req, res, next) => {
    const oldSend = res.send;
    res.send = function (data) {
      if (typeof data === 'string') {
        const responseData = JSON.parse(data);
        if (utils.isInstanceOf(Object, responseData.data) && !utils.isInstanceOf(Array, responseData.data) && req.resource) {
          const keepFields = [];
          let formattedResponse = {};
          if (responseData.data) {
            for (const field of req.resource.allowedFields) {
              if (field === '*') {
                break;
              } else {
                const fieldValue = utils.evalExprAndReturnVal(field, responseData.data);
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
              responseData.data = formattedResponse;
            }
            data = responseData;
            res.send = oldSend; // set function back to avoid the 'double-send'
            return res.send(data);
          }
        }
        res.send = oldSend; // set function back to avoid the 'double-send'
        return res.send(data);
      }
      res.send = oldSend;
      return res.send(data);
    };
    next();
  };
