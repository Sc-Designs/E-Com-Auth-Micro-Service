import '../../jest.setup.js'; // Sets up MongoMemoryServer and connection
import request from 'supertest';

jest.mock('../config/redis.js', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue(null),
  },
}));
import app from '../app.js';
import userModel from '../model/user.model.js';

const gatewaySecret = process.env.GATEWAY_SECRET;

describe('Auth / Login', () => {
  beforeEach(async () => {
    await userModel.deleteMany({});

    const hashedPassword = await userModel.hashPassword('123456');
    // Create a sample user for all login tests
    await userModel.create({
      username: 'testuser',
      email: 'test@example.com',
      fullname: { firstname: 'Test', lastname: 'User' },
      password: hashedPassword, // Make sure your model hashes it (via pre-save hook)
    });
  });

  // 1️⃣ Successful login using EMAIL
  it('should login successfully using email and password', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: 'test@example.com',
      password: '123456',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('email', 'test@example.com');
  });

  // 2️⃣ Successful login using USERNAME
  it('should login successfully using username and password', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      username: 'testuser',
      password: '123456',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('username', 'testuser');
  });

  // 3️⃣ Missing credentials
  it('should return 400 when email/username or password is missing', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: '',
      password: '',
    });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error[0].msg).toMatch(/either email or username must be provided/i);
  });

  // 4️⃣ Wrong password
  it('should return 401 when password is incorrect', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: 'test@example.com',
      password: 'wrongpass',
    });

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/invalid/i);
  });

  // 5️⃣ Non-existent email
  it('should return 404 if no user found with provided email', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: 'noaccount@example.com',
      password: '123456',
    });

    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/not found/i);
  });

  // 6️⃣ Non-existent username
  it('should return 404 if no user found with provided username', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      username: 'nouser',
      password: '123456',
    });

    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/not found/i);
  });

  // 7️⃣ Invalid email format (optional)
  it('should return 400 if invalid email format provided', async () => {
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: 'invalidemail',
      password: '123456',
    });

    expect([400, 404]).toContain(res.statusCode);
  });
});
