import '../../jest.setup.js'; // MongoMemoryServer setup
import request from 'supertest';
jest.mock('../config/redis.js', () => {
  const store = new Map();

  return {
    __esModule: true,
    default: {
      get: jest.fn((key) => Promise.resolve(store.get(key) ?? null)),
      set: jest.fn((key, value) => {
        store.set(key, value);
        return Promise.resolve('OK');
      }),
    },
  };
});
import app from '../app.js';
import userModel from '../model/user.model.js';

const gatewaySecret = process.env.GATEWAY_SECRET;

describe('Auth / Logout', () => {
  let token;

  beforeEach(async () => {
    await userModel.deleteMany({});

    const hashedPassword = await userModel.hashPassword('123456');

    await userModel.create({
      username: 'testuser',
      email: 'test@example.com',
      fullname: { firstname: 'Test', lastname: 'User' },
      password: hashedPassword,
    });

    const res = await request(app).post('/auth/login').set('x-gateway-secret', gatewaySecret).send({
      email: 'test@example.com',
      password: '123456',
    });

    token = res.body.token;
    expect(token).toBeDefined();
  });

  // ✅ 1. Successful logout
  it('should logout successfully and invalidate token', async () => {
    const res = await request(app)
      .post('/auth/logout')
      .set('x-gateway-secret', gatewaySecret)
      .set('Authorization', `Bearer ${token}`)
      .send({
        // send a non-empty refreshToken to satisfy validation
        refreshToken: 'dummy-refresh-token',
      });

    expect([200, 204]).toContain(res.statusCode);

    // Optional recheck: try accessing profile again
    const res2 = await request(app)
      .get('/auth/profile')
      .set('x-gateway-secret', gatewaySecret)
      .set('Authorization', `Bearer ${token}`);

    expect([401, 403]).toContain(res2.statusCode);
  });

  // 🚫 2. Logout without token
  it('should return 401 when trying to logout without token', async () => {
    const res = await request(app)
      .post('/auth/logout')
      .set('x-gateway-secret', gatewaySecret)
      // no Authorization header on purpose
      .send({
        // still provide refreshToken so we pass validation
        refreshToken: 'dummy-refresh-token',
      });

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('error');

    const err = res.body.error;

    // handle both string and array formats just in case
    if (Array.isArray(err)) {
      const msg = err[0]?.msg || JSON.stringify(err);
      expect(msg).toMatch(/token/i);
    } else {
      expect(String(err)).toMatch(/token/i);
    }
  });
});
