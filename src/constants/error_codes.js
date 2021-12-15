import { BAD_REQUEST } from 'http-status'


export const errorCodes = {
    RUNTIME_ERROR: {
        code: 'GENERIC_ERROR',
        status: BAD_REQUEST
    },
    INVALID_REQUEST: {
        code: 'VALIDATION_ERROR',
        status: BAD_REQUEST
    }
}