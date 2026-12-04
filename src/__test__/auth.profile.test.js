import '../../jest.setup.js'; // MongoMemoryServer setup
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

describe('Auth / Profile', () => {
  let token;

  beforeEach(async () => {
    await userModel.deleteMany({});

    // Create user
    await userModel.create({
      username: 'testuser',
      email: 'test@example.com',
      fullname: { firstname: 'Test', lastname: 'User' },
      password: await userModel.hashPassword('123456'),
      role: 'user',
    });

    // ✅ Login to get token (make sure login returns it in res.body.token)
    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: 'test@example.com',
      password: '123456',
    });

    token = res.body.token;
    expect(token).toBeDefined();
  });

  // ✅ 1. Successful profile fetch
  it('should return user profile when valid token provided', async () => {
    const res = await request(app)
      .get('/auth/profile')
      .set('x-gateway-secret', gatewaySecret)
      .set('Authorization', `Bearer ${token}`);

    expect([200, 201]).toContain(res.statusCode);
    expect(res.body).toHaveProperty('email', 'test@example.com');
    expect(res.body).toHaveProperty('username', 'testuser');
  }, 10000); // ⏰ Increase timeout for async operations

  // 🚫 2. Missing token
  it('should return 401 if no token provided', async () => {
    const res = await request(app).get('/auth/profile').set('x-gateway-secret', gatewaySecret);

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/token/i);
  });

  // 🚫 3. Invalid token
  it('should return 401 if token is invalid', async () => {
    const res = await request(app)
      .get('/auth/profile')
      .set('x-gateway-secret', gatewaySecret)
      .set('Authorization', 'Bearer invalidtoken123');

    // Middleware should catch invalid token
    expect([401, 500]).toContain(res.statusCode);
    expect(res.body).toHaveProperty('error');
  });
});
