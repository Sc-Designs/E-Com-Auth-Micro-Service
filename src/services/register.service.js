import userModel from '../model/user.model.js';
import logger from '../utils/logger.js';
import findUserByField from '../utils/userFinder.js';

const registerUserService = async (data) => {
  try {
    if (!data) {
      return {
        success: false,
        status: 500,
        message: 'internal server error',
      };
    }

    const { username, email, password, fullname, role = 'user', addresses = [] } = data;

    if (!username || !email || !password || !fullname.firstname || !fullname.lastname) {
      return {
        success: false,
        status: 400,
        message: 'Username, email, firstname, lastname, and password are required',
      };
    }

    // 1️⃣ Check if the user already exists (by username or email)
    const existingUser = await findUserByField(['email', 'username'], [email, username]);

    if (existingUser) {
      return {
        success: false,
        status: 400,
        message: 'User with this email or username already exists',
      };
    }

    // 2️⃣ Hash the password
    const hashedPassword = await userModel.hashPassword(password);

    // 3️⃣ Create new user
    const newUser = await userModel.create({
      username,
      email,
      password: hashedPassword,
      fullname: {
        firstname: fullname.firstname,
        lastname: fullname.lastname,
      },
      role,
      addresses,
    });

    // 4️⃣ Generate token
    const token = newUser.generateToken();

    // 5️⃣ Return clean response
    return {
      success: true,
      status: 201,
      message: 'User registered successfully',
      token,
      user: {
        id: newUser._id,
        username: newUser.username,
        fullname: {
          firstname: newUser.fullname.firstname,
          lastname: newUser.fullname.lastname,
        },
        email: newUser.email,
        role: newUser.role,
        addresses: newUser.addresses,
      },
    };
  } catch (err) {
    logger.error('Error in user registration:', err);
    return {
      success: false,
      status: 500,
      message: 'Internal server error',
    };
  }
};

export default registerUserService;
