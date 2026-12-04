import userModel from '../model/user.model.js';

const findUserByField = async (fields, value, includePassword = false, leanTrue = false) => {
  const selectedFields = includePassword ? '+password' : '';
  let query = {};

  if (typeof fields === 'string') {
    query = { [fields]: value };
  } else if (Array.isArray(fields)) {
    query = { $or: fields.map((f) => ({ [f]: value })) };
  } else if (typeof fields === 'object' && fields !== null) {
    query = { $or: Object.entries(fields).map(([key, val]) => ({ [key]: val })) };
  } else {
    throw new Error('Invalid input: expected string, array, or object for fields');
  }

  let userQuery = userModel.findOne(query).select(selectedFields);

  if (leanTrue) {
    userQuery = userQuery.lean();
  }

  return await userQuery;
};

export default findUserByField;
