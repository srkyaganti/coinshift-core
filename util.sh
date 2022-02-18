#!/bin/bash
DIR="src/modules/"
moduleName=$1
MODEL_CAPTALIZE=$(echo ${moduleName} | perl -pe 's/^(.)/uc($1)/e')
CURRENT_FOLDER=$(echo ${PWD} | grep -oE "[^/]+$")
if [[ ${CURRENT_FOLDER} != 'coinshift-core-v2' ]]
then 
    echo "Please go to coinshift-core-v1 folder"
    exit
fi

function addControllerCode() {
    echo "const { Router } = require('express');
        const Status = require('http-status');
        const container = require('src/container');
        module.exports = () => {
        const router = Router();
        const {
            response: { Success },
        } = container.cradle;
        const { logger } = container.cradle;
        return router;
        };
    "
}

CONTROLLER_CODE=$(addControllerCode)


function addServiceCode() {
    echo "const { define } = require('src/containerHelper');

        module.exports = define('${moduleName}Service', () => {

        return {};
        });
        ;"
}

SERVICE_CODE=$(addServiceCode)

function addRepositoryCode() {
    echo "const { define } = require('src/containerHelper');

        module.exports = define('${moduleName}Repository', ({ sequelize }) => {
        const modelModel = sequelize.modelName; // replace with your model name\r\n
        return {};
        });
    "
}

REPOSITORY_CODE=$(addRepositoryCode)

function addModelCode() {
    echo "module.exports = (sequelize, DataTypes) => {
        const ${MODEL_CAPTALIZE} = sequelize.define(
            '', // put your model name\r\n
            {
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },
            createdBy: {
                type: DataTypes.UUID,
                allowNull: true,
            },
            updatedBy: {
                type: DataTypes.UUID,
                allowNull: true,
            },
            },
            {
            underscored: true,
            underscoredAll: true,
            timestamps: true,
            }
        );

        ${MODEL_CAPTALIZE}.associate = function (models) {};
        return ${MODEL_CAPTALIZE};
        };
    "
}

MODEL_CODE=$(addModelCode)

if [[ ! -d "$DIR$moduleName" ]]
then
    mkdir "$DIR$moduleName"
    mkdir "$DIR$moduleName/controllers"

    CONTROLLER_FILE="$DIR$moduleName/controllers/index.js"
    touch $CONTROLLER_FILE
    echo $CONTROLLER_CODE > $CONTROLLER_FILE
    npx prettier --write $CONTROLLER_FILE
    npx eslint --fix $CONTROLLER_FILE

    mkdir "$DIR$moduleName/models"
    mkdir "$DIR$moduleName/models/mysql"
    
    MODEL_FILE="$DIR$moduleName/models/mysql/${moduleName}.js"
    touch $MODEL_FILE
    echo $MODEL_CODE > $MODEL_FILE
    npx prettier --write $MODEL_FILE
    npx eslint --fix $MODEL_FILE

    mkdir "$DIR$moduleName/services"

    SERVICE_FILE="$DIR$moduleName/services/${moduleName}Service.js"
    touch $SERVICE_FILE
    echo $SERVICE_CODE > $SERVICE_FILE
    npx prettier --write $SERVICE_FILE
    npx eslint --fix $SERVICE_FILE

    mkdir "$DIR$moduleName/repositories"
    REPOSITORY_FILE="$DIR$moduleName/repositories/${moduleName}Repository.js"

    touch $REPOSITORY_FILE
    echo $REPOSITORY_CODE > $REPOSITORY_FILE
    npx prettier --write $REPOSITORY_FILE
    npx eslint --fix $REPOSITORY_FILE

    echo "Folder structure created for module name ${moduleName}"
else
    echo "Directory exist"
fi