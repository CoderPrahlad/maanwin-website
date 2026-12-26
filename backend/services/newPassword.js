const Joi = require('joi');

// Keep passwords as strings so numeric passwords retain leading zeroes.
module.exports = Joi.string().min(8).max(12).pattern(/\S/);
