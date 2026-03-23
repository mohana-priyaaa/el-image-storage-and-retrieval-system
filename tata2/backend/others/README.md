# Backend (FastAPI Auth System)

## Setup

1. Create and configure your PostgreSQL database.
2. Copy `.env` template and set your credentials:

```
DATABASE_URL=postgresql://user:password@localhost:5432/dbname
JWT_SECRET=your_generated_secret_token
JWT_ALGORITHM=HS256
```

3. Install dependencies and run the server:

```bash
./run.sh
```

## Features
- JWT authentication (python-jose)
- Password hashing (passlib[bcrypt])
- Auto-creates roles and default superadmin on startup
- Endpoints:
  - `POST /login`
  - `POST /register` 