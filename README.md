# Smart Yatra Backend

Backend API for Smart Yatra, an AI-powered travel assistant mobile application.

## Technology Stack

- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- JWT Authentication
- bcryptjs

## Features

- User registration and login
- JWT-based authentication
- Password hashing
- Saved destinations
- My Trips management
- Reviews and subscriptions
- Place search
- Translation API
- MongoDB database integration

## Requirements

- Node.js 18+
- MongoDB Atlas account

## Installation

Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
cd smart-yatra-backend

## Deployment

The backend is intended for deployment on Render with MongoDB Atlas as its cloud database.

Configure environment variables in Render. Never upload `.env` or expose database credentials.

## Security

- Environment variables are used for secrets.
- Passwords are hashed using bcryptjs.
- JWT is used for authentication.
- MongoDB Atlas stores application data.

## Project

Smart Yatra - AI-Based Travel Assistant Mobile Application.
