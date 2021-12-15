import { BAD_REQUEST } from 'http-status'


export const errorCodes = {
    RUNTIME_ERROR: {
        code: 'generic',
        status: BAD_REQUEST
    },
    INVALID_REQUEST: {
        code: 'validation_error',
        status: BAD_REQUEST
    }
}