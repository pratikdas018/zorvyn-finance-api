process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-access-secret';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
process.env.AUTH_RATE_LIMIT_WINDOW_MS =
  process.env.AUTH_RATE_LIMIT_WINDOW_MS || '60000';
process.env.AUTH_RATE_LIMIT_MAX_LOGIN =
  process.env.AUTH_RATE_LIMIT_MAX_LOGIN || '50';
process.env.AUTH_RATE_LIMIT_MAX_REGISTER =
  process.env.AUTH_RATE_LIMIT_MAX_REGISTER || '8';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const RefreshToken = require('../src/models/RefreshToken');

let mongoServer;

const clearDatabase = async () => {
  const collections = mongoose.connection.collections;
  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany({}))
  );
};

const createUserAndLogin = async ({ name, email, password, role }) => {
  await User.create({ name, email, password, role });

  const response = await request(app).post('/api/auth/login').send({
    email,
    password
  });

  expect(response.status).toBe(200);
  return response.body.data;
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri(), {
    dbName: 'zorvyn_finance_test'
  });
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongoServer.stop();
});

describe('Auth Flow', () => {
  it('registers a user and stores a hashed refresh token', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Test Analyst',
      email: 'analyst@test.com',
      password: 'Password@123',
      role: 'analyst'
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.token).toBeTruthy();
    expect(response.body.data.accessToken).toBeTruthy();
    expect(response.body.data.refreshToken).toBeTruthy();
    expect(response.body.data.user.email).toBe('analyst@test.com');

    const tokenDoc = await RefreshToken.findOne({
      user: response.body.data.user.id,
      revokedAt: null
    }).lean();

    expect(tokenDoc).toBeTruthy();
    expect(tokenDoc.tokenHash).toBeTruthy();
    expect(tokenDoc.tokenHash).not.toBe(response.body.data.refreshToken);
    expect(tokenDoc.tokenHash).toHaveLength(64);
  });

  it('returns 401 for invalid login credentials', async () => {
    await User.create({
      name: 'Viewer User',
      email: 'viewer@test.com',
      password: 'Password@123',
      role: 'viewer'
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'viewer@test.com',
      password: 'WrongPassword@123'
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid credentials');
  });

  it('rotates refresh tokens and invalidates reused refresh tokens', async () => {
    const loginData = await createUserAndLogin({
      name: 'Rotate User',
      email: 'rotate@test.com',
      password: 'Password@123',
      role: 'analyst'
    });

    const oldRefreshToken = loginData.refreshToken;

    const refreshResponse = await request(app)
      .post('/api/auth/refresh-token')
      .send({ refreshToken: oldRefreshToken });

    expect(refreshResponse.status).toBe(200);
    expect(refreshResponse.body.data.refreshToken).toBeTruthy();
    expect(refreshResponse.body.data.refreshToken).not.toBe(oldRefreshToken);

    const reuseResponse = await request(app)
      .post('/api/auth/refresh-token')
      .send({ refreshToken: oldRefreshToken });

    expect(reuseResponse.status).toBe(401);
  });

  it('revokes refresh token on logout', async () => {
    const loginData = await createUserAndLogin({
      name: 'Logout User',
      email: 'logout@test.com',
      password: 'Password@123',
      role: 'viewer'
    });

    const logoutResponse = await request(app).post('/api/auth/logout').send({
      refreshToken: loginData.refreshToken
    });

    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.body.message).toBe('Logout successful');

    const refreshAfterLogout = await request(app)
      .post('/api/auth/refresh-token')
      .send({ refreshToken: loginData.refreshToken });

    expect(refreshAfterLogout.status).toBe(401);
  });
});

describe('RBAC', () => {
  it('blocks viewer from creating transactions', async () => {
    const viewer = await createUserAndLogin({
      name: 'Viewer User',
      email: 'viewer@rbac.com',
      password: 'Password@123',
      role: 'viewer'
    });

    const response = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${viewer.accessToken}`)
      .send({
        amount: 100,
        type: 'expense',
        category: 'food',
        description: 'Dinner'
      });

    expect(response.status).toBe(403);
  });

  it('allows analyst on dashboard but blocks analyst from admin user routes', async () => {
    const analyst = await createUserAndLogin({
      name: 'Analyst User',
      email: 'analyst@rbac.com',
      password: 'Password@123',
      role: 'analyst'
    });

    const dashboardResponse = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${analyst.accessToken}`);
    expect(dashboardResponse.status).toBe(200);

    const usersResponse = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${analyst.accessToken}`);
    expect(usersResponse.status).toBe(403);
  });

  it('allows admin to access users route', async () => {
    const admin = await createUserAndLogin({
      name: 'Admin User',
      email: 'admin@rbac.com',
      password: 'Password@123',
      role: 'admin'
    });

    const response = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${admin.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
});

describe('Transactions', () => {
  it('supports admin CRUD with soft-delete behavior', async () => {
    const admin = await createUserAndLogin({
      name: 'Admin Tx User',
      email: 'admin@tx.com',
      password: 'Password@123',
      role: 'admin'
    });

    const createResponse = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        amount: 1250.25,
        type: 'income',
        category: 'salary',
        description: 'Payroll'
      });

    expect(createResponse.status).toBe(201);
    const transactionId = createResponse.body.data._id;

    const getResponse = await request(app)
      .get(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(getResponse.status).toBe(200);
    expect(getResponse.body.data.description).toBe('Payroll');

    const updateResponse = await request(app)
      .put(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ description: 'Payroll Updated' });
    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data.description).toBe('Payroll Updated');

    const deleteResponse = await request(app)
      .delete(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.body.data.isDeleted).toBe(true);

    const getDeletedResponse = await request(app)
      .get(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(getDeletedResponse.status).toBe(404);
  });

  it('allows viewer to list transactions but blocks viewer updates', async () => {
    const admin = await createUserAndLogin({
      name: 'Admin List User',
      email: 'admin@list.com',
      password: 'Password@123',
      role: 'admin'
    });

    const viewer = await createUserAndLogin({
      name: 'Viewer List User',
      email: 'viewer@list.com',
      password: 'Password@123',
      role: 'viewer'
    });

    const createResponse = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        amount: 99.99,
        type: 'expense',
        category: 'food',
        description: 'Lunch'
      });
    const transactionId = createResponse.body.data._id;

    const listResponse = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${viewer.accessToken}`);

    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data.total).toBe(1);

    const updateResponse = await request(app)
      .put(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${viewer.accessToken}`)
      .send({ description: 'Changed by viewer' });

    expect(updateResponse.status).toBe(403);
  });
});

describe('Auth Route Rate Limiting', () => {
  it('limits repeated login attempts', async () => {
    let rateLimited = false;

    for (let index = 0; index < 80; index += 1) {
      const response = await request(app).post('/api/auth/login').send({
        email: `invalid-${index}@example.com`,
        password: 'WrongPassword@123'
      });

      if (response.status === 429) {
        rateLimited = true;
        expect(response.body.message).toMatch(/Too many login attempts/i);
        break;
      }
    }

    expect(rateLimited).toBe(true);
  });

  it('limits repeated registration attempts', async () => {
    let rateLimited = false;

    for (let index = 0; index < 20; index += 1) {
      const response = await request(app).post('/api/auth/register').send({
        name: `Rate Limit User ${index}`,
        email: `rate-limit-${index}@example.com`,
        password: 'Password@123',
        role: 'viewer'
      });

      if (response.status === 429) {
        rateLimited = true;
        expect(response.body.message).toMatch(/Too many registration attempts/i);
        break;
      }
    }

    expect(rateLimited).toBe(true);
  });
});
