import { resolve } from "../src/container";

const sequelize = resolve('sequelize').sequelize
const models = (name) => resolve('sequelize')[name]
const services = (name) => resolve(name)
const infra = (name) => resolve(name)

module.exports = {
    sequelize,
    models,
    services,
    infra
}