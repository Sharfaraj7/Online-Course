# CourseHub (Beginner Version)

A beginner-friendly course enrollment project using:
- Next.js (JavaScript) frontend
- Node.js + Express backend
- MongoDB + Mongoose database

## 1. Requirements
Install Node.js 20+ and have MongoDB running, or create a free MongoDB Atlas database.

## 2. Start the backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
Edit `.env` and put your MongoDB connection string and a long JWT secret.

## 3. Start the frontend
Open a second terminal:
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```
Open http://localhost:3000

## 4. Create an admin
Public registration only allows Student and Instructor roles.
After registering a normal user, use MongoDB Compass to change that user's `role` field to `admin`, or use the seed instructions in backend/README-ADMIN.md.

## 5. Demo checkout
The checkout button creates an enrollment record. It does not take real payment or store card information.

## Learning order
1. Read backend/server.js first.
2. Understand the three database models.
3. Test the API using the website.
4. Read frontend/app/page.js.
5. Try adding validation, search, and a real payment provider later.

This is a learning project. Before real deployment, add proper payment gateway verification, stronger security, tests, email verification, and production configuration.
