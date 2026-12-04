import * as argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import { env } from '../config/keys.js';

const addressSchema = new mongoose.Schema({
  street: String,
  city: String,
  state: String,
  zip: String,
  country: String,
});

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    select: false,
    required: true,
  },
  fullname: {
    firstname: {
      type: String,
      required: true,
    },
    lastname: {
      type: String,
      required: true,
    },
  },
  role: {
    type: String,
    enum: ['user', 'seller'],
    default: 'user',
  },
  addresses: [addressSchema],
});

userSchema.methods.generateToken = function () {
  return jwt.sign(
    { id: this._id, username: this.username, email: this.email, role: this.role },
    env.JWT_SECRET,
    {
      expiresIn: '7d',
    }
  );
};

userSchema.methods.isPasswordMatch = async function (password) {
  return await argon2.verify(this.password, password);
};

userSchema.statics.hashPassword = async function (password) {
  return await argon2.hash(password);
};

const userModel = mongoose.model('user', userSchema);

export default userModel;
