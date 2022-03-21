module.exports =
  ({ utils, response, requestIdempotencyService }) =>
  (req, res, next) => {
    const oldSend = res.send;
    res.send = async function (data) {
      // applicable for only CREATE_TRANSACTION
      if (req.headers['x-request-id'] && req?.resource?.actionName === 'CREATE_TRANSACTION') {
        // save it in dynamodb for now
        await requestIdempotencyService.create({ requestId: req.headers['x-request-id'], payload: { data: JSON.parse(data)?.data } });
      }
      if (typeof data === 'string' && req?.resource?.allowedFields) {
        const responseData = JSON.parse(data);
        // for object
        if (utils.isInstanceOf(Object, responseData.data) && !utils.isInstanceOf(Array, responseData.data) && req.resource.allowedFields) {
          if (responseData.data) {
            const { formattedResponse } = response.sanitizedResponse({ allowedFields: req.resource.allowedFields, response: responseData.data });
            Object.entries(formattedResponse).length && (responseData.data = formattedResponse);
            data = responseData;
            res.send = oldSend; // set function back to avoid the 'double-send'
            return res.send(data);
          }
        }
        // for array of objects
        if (utils.isInstanceOf(Object, responseData.data) && utils.isInstanceOf(Array, responseData.data) && req.resource.allowedFields) {
          const formattedResponseArr = [];
          if (responseData.data) {
            for (const payload of responseData.data) {
              const { formattedResponse } = response.sanitizedResponse({ allowedFields: req.resource.allowedFields, response: payload });
              Object.entries(formattedResponse).length && formattedResponseArr.push(utils.dotStringToObj(formattedResponse));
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
