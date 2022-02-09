const { expect } = require('chai');
const { faker } = require('@faker-js/faker');
const { response } = require('../factory');

describe('Response Transformer', () => {
  it('Plain Object', async () => {
    const payload = {
      id: faker.datatype.uuid(),
      name: faker.name.findName(),
      email: faker.internet.email(),
      createdBy: faker.datatype.uuid(),
      updatedBy: faker.datatype.uuid(),
    };
    const allowedFields = ['id', 'name', 'email'];
    const { formattedResponse } = response.sanitizedResponse({ allowedFields, response: payload });
    console.log(formattedResponse);
    expect(formattedResponse).to.not.haveOwnProperty('createdBy');
    expect(formattedResponse).to.not.haveOwnProperty('updatedBy');
    expect(formattedResponse).to.haveOwnProperty('name');
  });

  it('Plain Object Complex', async () => {
    const payload = {
      id: faker.datatype.uuid(),
      name: faker.name.findName(),
      email: faker.internet.email(),
      createdBy: faker.datatype.uuid(),
      updatedBy: faker.datatype.uuid(),
    };
    const allowedFields = ['*', '!name'];
    const { formattedResponse } = response.sanitizedResponse({ allowedFields, response: payload });
    expect(formattedResponse).to.not.haveOwnProperty('name');
    expect(formattedResponse).to.haveOwnProperty('email');
  });

  it('Plain Nested Object Remove Nested Object', async () => {
    const payload = {
      id: faker.datatype.uuid(),
      user: {
        name: faker.name.findName(),
        email: faker.internet.email(),
      },
      createdBy: faker.datatype.uuid(),
      updatedBy: faker.datatype.uuid(),
    };
    const allowedFields = ['*', '!user*'];
    const { formattedResponse } = response.sanitizedResponse({ allowedFields, response: payload });
    expect(formattedResponse).to.haveOwnProperty('id');
    expect(formattedResponse).to.not.haveOwnProperty('user');
  });

  it('Plain Nested Object Remove Nested field', async () => {
    const payload = {
      id: faker.datatype.uuid(),
      user: {
        name: faker.name.findName(),
        email: faker.internet.email(),
      },
      createdBy: faker.datatype.uuid(),
      updatedBy: faker.datatype.uuid(),
    };
    const allowedFields = ['*', '!user.name'];
    const { formattedResponse } = response.sanitizedResponse({ allowedFields, response: payload });
    expect(formattedResponse).to.haveOwnProperty('id');
    expect(formattedResponse).to.deep.nested.property('user.email');
    expect(formattedResponse).to.not.deep.nested.property('user.name');
  });
});
