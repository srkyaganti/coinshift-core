import { sign, verify as _verify } from 'jsonwebtoken'

module.exports = ({ config }) => {
    const signin = (payload, secretKey, options = {}) => {
        return sign(payload, secretKey, options)
    }

    const verify = (token, secretKey = config.secretKey) => {
        return _verify(token, secretKey)
    }

    return {
        signin,
        verify
    }
}