import { body, validationResult } from 'express-validator';

const responseWithValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

const registerUserValidations = [
  body('username')
    .isString()
    .withMessage('Username must be a string')
    .isLength({ min: 3 })
    .withMessage('Username must be at least 3 characters long'),

  body('email').isEmail().withMessage('Invalid email address'),

  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),

  body('fullname.firstname')
    .isString()
    .withMessage('First name must be a string')
    .notEmpty()
    .withMessage('First name is required'),

  body('fullname.lastname')
    .isString()
    .withMessage('Last name must be a string')
    .notEmpty()
    .withMessage('Last name is required'),

  responseWithValidationErrors,
];

const loginUserValidation = [
  body('email').isEmail().optional().withMessage('Invalid email address'),

  body('username').isString().optional().withMessage('Username must be a string'),

  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 charecters long'),

  (req, res, next) => {
    if (!req.body.email && !req.body.username) {
      return res
        .status(400)
        .json({ error: [{ msg: 'Either email or username must be provided' }] });
    }
    responseWithValidationErrors(req, res, next);
  },
];

const logOutUserValidation = [
  body('refreshToken')
    .isString()
    .withMessage('Refresh token must be provided')
    .notEmpty()
    .withMessage('Refersh token cannot be empty'),

  responseWithValidationErrors,
];

export { registerUserValidations, loginUserValidation, logOutUserValidation };
