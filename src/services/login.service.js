import logger from '../utils/logger.js';
import findUserByField from '../utils/userFinder.js';

const loginUserService = async ({ email, username, password }) => {
  try {
    // 1️⃣ Find the user by email
    const user = await findUserByField(['email', 'username'], [email, username], true);

    if (!user) {
      return {
        success: false,
        status: 404,
        message: 'User not found',
      };
    }

    // 2️⃣ Verify the password using the model's static method
    const isPasswordValid = await user.isPasswordMatch(password);

    if (!isPasswordValid) {
      return {
        success: false,
        status: 401,
        message: 'Invalid email or password',
      };
    }

    // 3️⃣ Generate JWT token
    const token = user.generateToken();

    // 4️⃣ Return clean response (excluding password)
    return {
      success: true,
      status: 200,
      message: 'User logged in successfully',
      user: {
        id: user._id,
        username: user.username,
        fullname: {
          firstname: user.fullname.firstname,
          lastname: user.fullname.lastname,
        },
        email: user.email,
        role: user.role,
        addresses: user.addresses,
      },
      token,
    };
  } catch (err) {
    logger.error('Error in user login:', err);
    return {
      success: false,
      status: 500,
      message: 'Internal server error',
    };
  }
};

export default loginUserService;
