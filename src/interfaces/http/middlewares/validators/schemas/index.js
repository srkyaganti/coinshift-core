const { create } = require('./user')
const { networkFee } = require('./networkFee')

module.exports = {
    'post' : {
        '/V1/users': create
    },
    'get': {
        '/V1/networkFee': networkFee
    }
}