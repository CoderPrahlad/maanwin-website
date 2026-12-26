const test = require('node:test');
const assert = require('node:assert/strict');
const password = require('./services/newPassword').required();

test('accepts 8 to 12 characters including numeric passwords', () => {
  for (const value of ['01234567','123456789012','abc12345','password','P@ss-1234']) {
    const result = password.validate(value);
    assert.ifError(result.error);
    assert.equal(result.value, value);
  }
  for (const value of ['1234567','1234567890123','        ',undefined]) {
    assert.ok(password.validate(value).error);
  }
});
