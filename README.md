# Zorvyn Finance API

## Project Overview
Zorvyn Finance API is a RESTful backend for a finance dashboard system. It provides JWT-based authentication, role-based access control, user management, transaction management, and analytics endpoints for summaries and trends.

## Tech Stack
- Node.js
- Express.js
- MongoDB + Mongoose
- JWT authentication (access + refresh tokens)
- bcryptjs password hashing
- express-validator input validation
- express-rate-limit brute-force protection
- dotenv environment configuration
- Swagger UI (OpenAPI documentation)
- morgan HTTP request logging
- CORS (cross-origin resource sharing)
- Jest + Supertest integration tests

## Setup Instructions
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Update values if needed
3. Run the server (development):
   ```bash
   npm run dev
   ```
4. Optional: seed the database:
   ```bash
   npm run seed
   ```
5. Run automated tests:
   ```bash
   npm test
   ```

## Environment Variables
| Name | Default | Description |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | - | MongoDB connection string |
| `MONGO_CONNECT_RETRIES` | `5` | DB connection retry attempts |
| `MONGO_CONNECT_RETRY_DELAY_MS` | `1500` | DB retry backoff base delay |
| `JWT_SECRET` | - | Access token signing secret |
| `JWT_REFRESH_SECRET` | `JWT_SECRET` fallback | Refresh token signing secret |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token expiry |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token expiry |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window for auth routes |
| `AUTH_RATE_LIMIT_MAX_LOGIN` | `10` | Max login attempts per window/IP |
| `AUTH_RATE_LIMIT_MAX_REGISTER` | `5` | Max register attempts per window/IP |

## API Documentation
- Swagger UI: `/api/docs`
- OpenAPI JSON: `/api/docs.json`

## Postman Collection
- Import `Zorvyn-Finance-API.postman_collection.json`
- Set `baseUrl` (default `http://localhost:5000`)
- After login, set the `token` variable for protected routes (use `accessToken`)

## API Endpoints
| Method | Path | Role Required | Description |
|---|---|---|---|
| POST | /api/auth/register | Public | Register a user and return access + refresh tokens |
| POST | /api/auth/login | Public | Login and return access + refresh tokens |
| POST | /api/auth/refresh-token | Public | Rotate refresh token and issue a new access token |
| POST | /api/auth/logout | Public | Revoke a refresh token (logout session) |
| GET | /api/users | Admin | List users (paginated) |
| GET | /api/users/:id | Admin | Get single user |
| PUT | /api/users/:id | Admin | Update user (name, role, isActive) |
| DELETE | /api/users/:id | Admin | Soft delete user (isActive=false) |
| POST | /api/transactions | Admin | Create transaction |
| GET | /api/transactions | Viewer, Analyst, Admin | List transactions (filters + pagination) |
| GET | /api/transactions/:id | Viewer, Analyst, Admin | Get transaction |
| PUT | /api/transactions/:id | Admin | Update transaction |
| DELETE | /api/transactions/:id | Admin | Soft delete transaction |
| GET | /api/dashboard/summary | Analyst, Admin | Summary totals |
| GET | /api/dashboard/category-breakdown | Analyst, Admin | Grouped totals by category |
| GET | /api/dashboard/monthly-trends | Analyst, Admin | Last 12 months income/expense |
| GET | /api/dashboard/recent-activity | Analyst, Admin | Last 10 transactions |

## Sample Auth Response
```json
{
  "success": true,
  "data": {
    "token": "<access_token>",
    "accessToken": "<access_token>",
    "refreshToken": "<refresh_token>",
    "user": {
      "id": "65f2c2c1d1d1d1d1d1d1d1d1",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "role": "analyst",
      "isActive": true
    }
  },
  "message": "Login successful"
}
```

## Security Notes
- Access tokens are short-lived (`15m` by default).
- Refresh tokens are long-lived (`7d` by default), hashed in DB, and stored per session.
- Refresh flow rotates refresh tokens and revokes old ones.
- Logout revokes the supplied refresh token.
- Auth routes (`/api/auth/login`, `/api/auth/register`) are rate-limited per IP.
