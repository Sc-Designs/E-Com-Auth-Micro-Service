import redisClient from '../config/redis.js';
import loginUserService from '../services/login.service.js';
import registerUserService from '../services/register.service.js';
import logger from '../utils/logger.js';

const registerUser = async (req, res) => {
  try {
    const { username, email, fullname, password, role, addresses } = req.body;

    // 1️⃣ Basic validation
    if (!username || !email || !password || !fullname.firstname || !fullname.lastname) {
      return res
        .status(400)
        .json({ error: 'Username, email, firstname, lastname and password are required' });
    }

    // 2️⃣ Call the service to register user
    const result = await registerUserService({
      username,
      email,
      password,
      fullname,
      role,
      addresses,
    });

    // 3️⃣ Send response from service
    if (result.success) {
      res.cookie('token', result.token, {
        httpOnly: true,
        secure: true,
        maxAge: 24 * 60 * 60 * 1000,
      });
      return res.status(result.status).json(result);
    } else {
      return res.status(result.status).json({ error: result.message });
    }
  } catch (err) {
    logger.error('Error in user registration:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const loginUser = async (req, res) => {
  try {
    const { email, username, password } = req.body;

    // 1️⃣ Basic validation
    if ((!email && !username) || !password) {
      return res.status(400).json({ error: 'Email or username and password are required' });
    }

    // 2️⃣ Call the service to login user
    const result = await loginUserService({ email, username, password });

    // 3️⃣ Send response from service
    if (result.success) {
      return res.status(result.status).json(result);
    } else {
      return res.status(result.status).json({ error: result.message });
    }
  } catch (err) {
    logger.error('Error in user login:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const user = req.user;
    return res.status(200).json(user);
  } catch (error) {
    logger.error('Error in getting user profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const logOutUser = (req, res) => {
  try {
    const token = req.token;
    redisClient.set(token, 'logout', 'EX', 60 * 60 * 24);
    return res.status(200).json({ message: 'Log-Out successfully.' });
  } catch (err) {
    logger.error('Error in user logOut:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export { registerUser, loginUser, getUserProfile, logOutUser };
