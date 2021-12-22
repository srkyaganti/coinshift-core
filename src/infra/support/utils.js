import { v4 as uuidv4 } from 'uuid';
module.exports = () => {
    const getUUID = () => {
        return uuidv4();
    }
    return {
        getUUID
    }
}