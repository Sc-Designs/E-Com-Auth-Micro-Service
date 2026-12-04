import '../../jest.setup.js'; // Sets up MongoMemoryServer and connection
import userModel from '../model/user.model.js';
import registerUserService from '../services/register.service.js';

describe('Register User Service', () => {
  beforeEach(async () => {
    await userModel.deleteMany({});
  });

  // 1️⃣ Successful registration
  it('should register a new user successfully', async () => {
    const res = await registerUserService({
      username: 'testuser',
      email: 'test@example.com',
      password: '123456',
      fullname: { firstname: 'Test', lastname: 'User' },
    });

    expect(res.success).toBe(true);
    expect(res.status).toBe(201);
    expect(res.user.username).toBe('testuser');
    expect(res.user.email).toBe('test@example.com');
    expect(res.user.role).toBe('user');
    expect(res.token).toBeDefined();
  });

  // 2️⃣ Duplicate email or username
  it('should not allow duplicate email or username', async () => {
    await registerUserService({
      username: 'testuser',
      email: 'test@example.com',
      password: '123456',
      fullname: { firstname: 'Test', lastname: 'User' },
    });

    const res = await registerUserService({
      username: 'testuser',
      email: 'test@example.com',
      password: 'abcdef',
      fullname: { firstname: 'Test2', lastname: 'User2' },
    });

    expect(res.success).toBe(false);
    expect(res.status).toBe(400);
    expect(res.message).toMatch(/already exists/i);
  });

  // 3️⃣ Missing username
  it('should require username', async () => {
    const res = await registerUserService({
      email: 'test2@example.com',
      password: '123456',
      fullname: { firstname: 'Test2', lastname: 'User2' },
    });

    expect(res.success).toBe(false);
    expect(res.status).toBe(400);
    expect(res.message).toMatch(/required/i);
  });

  // 4️⃣ Missing email
  it('should require email', async () => {
    const res = await registerUserService({
      username: 'test2',
      password: '123456',
      fullname: { firstname: 'Test2', lastname: 'User2' },
    });

    expect(res.success).toBe(false);
    expect(res.status).toBe(400);
    expect(res.message).toMatch(/required/i);
  });

  // 5️⃣ Missing password
  it('should require password', async () => {
    const res = await registerUserService({
      username: 'test2',
      email: 'test2@example.com',
      fullname: { firstname: 'Test2', lastname: 'User2' },
    });

    expect(res.success).toBe(false);
    expect(res.status).toBe(400);
    expect(res.message).toMatch(/required/i);
  });

  // 6️⃣ Role assignment
  it('should allow role assignment', async () => {
    const res = await registerUserService({
      username: 'selleruser',
      email: 'seller@example.com',
      password: '123456',
      role: 'seller',
      fullname: { firstname: 'Seller', lastname: 'User' },
    });

    expect(res.success).toBe(true);
    expect(res.user.role).toBe('seller');
  });

  // 7️⃣ Storing addresses
  it('should store addresses correctly', async () => {
    const res = await registerUserService({
      username: 'addressuser',
      email: 'address@example.com',
      password: '123456',
      fullname: { firstname: 'Address', lastname: 'User' },
      addresses: [
        { street: '123 Main', city: 'City', state: 'State', zip: '12345', country: 'Country' },
      ],
    });

    expect(res.success).toBe(true);
    expect(res.user.addresses.length).toBe(1);
    expect(res.user.addresses[0].city).toBe('City');
  });

  // 8️⃣ Unexpected errors (optional, simulate by passing null)
  it('should return 500 on unexpected errors', async () => {
    const res = await registerUserService(null); // this triggers the catch block

    expect(res.success).toBe(false);
    expect(res.status).toBe(500);
    expect(res.message).toMatch(/internal server error/i);
  });
});
