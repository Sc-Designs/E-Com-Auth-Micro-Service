import express from 'express';

import * as userController from '../controllers/user.controller.js';
import * as validator from '../Middleware/validator.middleware.js';
import authMiddleware from './../Middleware/auth.middleware.js';

const router = express.Router();

router.post('/register', validator.registerUserValidations, userController.registerUser);

router.post('/login', validator.loginUserValidation, userController.loginUser);

router.get('/profile', authMiddleware, userController.getUserProfile);

router.post('/logout', validator.logOutUserValidation, authMiddleware, userController.logOutUser);

export default router;
