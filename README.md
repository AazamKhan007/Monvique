# Monvique

Monvique is a full-stack e-commerce application for browsing products, managing a cart, and placing orders. It also includes an admin area for managing products and users.

**Live store:** [monvique-kart.vercel.app](https://monvique-kart.vercel.app)

## Features

- Product browsing, search, and product details
- Sign-up, login, and session-based authentication
- Shopping cart, buy now, order history, and Razorpay checkout
- Admin tools for products, users, and analytics
- Image uploads with optional Cloudinary integration

## Tech stack

- **Frontend:** React, React Router, and Vite
- **Backend:** Node.js, Express, and Mongoose
- **Database:** MongoDB
- **Services:** Vercel, Razorpay, and Cloudinary

## Project structure

```text
frontend/       React application
backend/        Express API, routes, controllers, and models
.github/        GitHub Actions workflows
```

## Run locally

You will need Node.js, npm, and a MongoDB database.

1. Clone the repository.

   ```bash
   git clone https://github.com/AazamKhan007/Monvique.git
   cd Monvique
   ```

2. Create `backend/.env` with your own values. The frontend defaults to port 5000 for the API, so set the backend port to match.

   ```dotenv
   PORT=5000
   MONGO_URL=mongodb://localhost:27017/Amazon
   SESSION_SECRET=replace-with-a-long-random-secret
   ```

3. Start the backend in one terminal.

   ```bash
   cd backend
   npm install
   npm start
   ```

4. Start the frontend in another terminal.

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   Open the local URL printed by Vite, normally http://localhost:5173.

For a remote MongoDB instance, replace `MONGO_URL` with its connection string. Keep environment files and credentials private.

## Optional configuration

- Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env` to enable Razorpay payments.
- Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env` to enable Cloudinary uploads. `CLOUDINARY_FOLDER` is optional.
- Set `FRONTEND_ORIGIN` or comma-separated `FRONTEND_ORIGINS` in the backend for additional allowed frontend origins.
- Set `VITE_API_BASE` in the frontend if the API is hosted elsewhere. For example, use `http://localhost:5000/api` for local development.

## Deployment and health check

The frontend is deployed at [monvique-kart.vercel.app](https://monvique-kart.vercel.app). The frontend configuration points to the backend at `https://monvique-an7h.vercel.app/api`.

A GitHub Actions workflow checks the backend health endpoint weekly and can also be run manually from the repository's Actions tab. A successful check requires the backend to connect to MongoDB. Scheduled runs can be delayed or disabled after repository inactivity, so they do not guarantee continuous availability.
