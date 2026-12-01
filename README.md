# Nahj

Nahj is a student learning and academic community platform. It brings study resources, questions and answers, conversations, notifications, and study rooms into one place.

## Tech stack

- **Frontend:** React with Vite
- **Backend:** Node.js, Express, and Socket.IO
- **Database:** MongoDB with Mongoose
- **File storage:** Cloudinary

## Repository structure

The project is maintained in one Git repository and deployed as separate frontend and backend services.

```text
Nahj/
├── frontend/   # React + Vite application
├── backend/    # Express API and Socket.IO server
├── .gitignore
└── README.md
```

If your frontend directory has a different name, use that directory name in the commands and deployment settings below.

## Requirements

- Node.js (use a current LTS release)
- npm
- A MongoDB database
- A Cloudinary account for file storage

## Run locally

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/nahj.git
cd nahj
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `backend/.env` file. Add the environment variables used by the backend configuration. A typical setup looks like this:

```env
# Local development only. Render provides PORT automatically in production.
PORT=5000

# Use the exact database variable name referenced in backend/config/db.js.
MONGODB_URI=your_mongodb_connection_string

# Use the exact JWT secret variable name referenced by the authentication code.
JWT_SECRET=replace_with_a_long_random_secret

# Local Vite development URL. Change this to the deployed frontend origin in production.
CLIENT_URL=http://localhost:5173

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

**Important:** `MONGODB_URI` and `JWT_SECRET` are example names. Check `backend/config/db.js` and the authentication code and use the exact variable names your code reads. Do not commit `.env` files or put secrets in frontend environment variables.

Start the backend:

```bash
npm run dev
```

The backend normally runs at `http://localhost:5000` when `PORT=5000` is set locally.

### 3. Configure the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

If the frontend is configured to read `VITE_API_URL`, create `frontend/.env` with:

```env
VITE_API_URL=http://localhost:5000
```

Start the Vite development server:

```bash
npm run dev
```

Vite will print the local frontend URL in the terminal, usually `http://localhost:5173`.

## Deployment on Render

Use the same GitHub repository for both services. Deploy the frontend and backend separately so each can be configured and restarted independently.

### Backend: Render Web Service

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |

Add the backend environment variables in the Render dashboard. Set `CLIENT_URL` to the exact public origin of the deployed frontend, for example:

```env
CLIENT_URL=https://your-frontend-name.onrender.com
```

Do **not** manually set `PORT` on Render. Render assigns the port and exposes it through `process.env.PORT`. The backend should listen on that value and bind to `0.0.0.0`.

Keep MongoDB and Cloudinary credentials, JWT secrets, and other private values in the backend service's environment settings.

### Frontend: Render Static Site

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

If the frontend uses `VITE_API_URL`, set it in the Static Site's environment settings to the deployed backend URL, for example:

```env
VITE_API_URL=https://your-backend-name.onrender.com
```

If the app uses React Router, add a Render rewrite rule so client-side routes resolve to `index.html`:

| Source | Destination | Action |
|---|---|---|
| `/*` | `/index.html` | Rewrite |

After deployment, confirm that the backend's `CLIENT_URL` matches the frontend's actual public URL exactly. Update it if the frontend URL changes. The frontend API URL must point to the backend, not `localhost`.

## Useful backend scripts

Run these commands from the `backend` directory:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the backend with nodemon for development |
| `npm start` | Start the backend in production mode |
| `npm run test:cloudinary` | Check that Cloudinary uploads and cleanup work |
| `npm run migrate:cloudinary` | Run the local-upload migration script |

Review the migration script and back up relevant data before running it against production.

## Security notes

- Never commit `.env` files, API secrets, database credentials, or JWT secrets.
- Keep Cloudinary credentials on the backend. Do not prefix private credentials with `VITE_`.
- Configure CORS so the backend accepts requests only from the intended frontend origin.
- Protect private resources and voice recordings with backend authentication and authorization checks. A hard-to-guess URL alone is not access control.
- Render's service filesystem is ephemeral by default. Store persistent user uploads in Cloudinary or another persistent object-storage service rather than relying on files saved locally by the server.

## License

No license has been specified yet.
