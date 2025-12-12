# Virtual Pet Backend

A Node.js/Express backend API for the Virtual Pet application, providing user authentication, pet management, and data persistence with MongoDB.

## Features

- **User Authentication**: JWT-based signup and login
- **Pet Management**: CRUD operations for virtual pets
- **Nickname System**: Persistent pet nicknames per user
- **Secure Passwords**: Bcrypt hashing for password security
- **CORS Support**: Cross-origin requests enabled
- **Environment Configuration**: dotenv for secure credential management

## Technologies Used

- **Node.js**: JavaScript runtime
- **Express.js**: Web framework for API endpoints
- **MongoDB**: NoSQL database for data storage
- **JWT**: JSON Web Tokens for authentication
- **bcrypt**: Password hashing
- **CORS**: Cross-origin resource sharing
- **dotenv**: Environment variable management

## Installation

1. Ensure you have Node.js (v16 or higher) and MongoDB installed.
2. Navigate to the backend directory:
   ```bash
   cd backend
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

## Configuration

1. Create a `.env` file in the backend directory with the following variables:
   ```
   MONGO_URI=mongodb+srv://your-connection-string
   DB_NAME=your-database-name
   USERS_COLLECTION=users
   PETS_COLLECTION=pets
   JWT_SECRET=your-secret-key
   ACCESS_TOKEN_EXPIRE_MINUTES=30m
   PORT=8081
   ```

2. Replace the placeholder values with your actual MongoDB connection string and preferences.

## Usage

1. Start the development server:
   ```bash
   npm run dev
   ```
   Or run directly:
   ```bash
   node index.js
   ```
   The API will be available at `http://localhost:8081`.

## API Endpoints

### Authentication
- `POST /signup` - Register a new user
  - Body: `{ "username": "string", "password": "string" }`
- `POST /login` - Authenticate user
  - Body: `{ "username": "string", "password": "string" }`

### User Management
- `GET /user` - Get user profile (requires auth)
- `PUT /user/password` - Change password (requires auth)
  - Body: `{ "oldPassword": "string", "newPassword": "string" }`
- `PUT /user/pet-nickname` - Update pet nickname (requires auth)
  - Body: `{ "petId": "string", "nickname": "string" }`

### Pet Management
- `GET /pets` - Get all pets
- `GET /pets/:id` - Get pet by ID
- `POST /pets/seed` - Seed pets from data.json (requires auth)
  - Query: `?force=true` to clear existing pets

## Database Schema

### Users Collection
```json
{
  "_id": "ObjectId",
  "username": "string",
  "password": "hashed_string",
  "petNicknames": [
    {
      "petId": "string",
      "nickname": "string"
    }
  ],
  "createdAt": "Date"
}
```

### Pets Collection
```json
{
  "_id": "ObjectId",
  "id": "number",
  "name": "string",
  "type": "string",
  "img": "string",
  "interactionModule": [
    {
      "action": "string",
      "status": "string",
      "increment": "number",
      "svgBad": "string"
    }
  ]
}
```

## Scripts

- `npm run dev` - Start development server with auto-reload
- `node index.js` - Start production server
- `node seed-pets.js` - Seed pets collection from data.json
- `node list-users.js` - List all users in the database

## Security

- Passwords are hashed using bcrypt with 10 salt rounds
- JWT tokens expire after 30 minutes by default
- Authentication middleware protects sensitive endpoints
- CORS is configured for frontend communication

## Development

### Adding New Endpoints
1. Define the route in `index.js`
2. Add authentication middleware if required
3. Implement the handler logic
4. Test with curl or Postman

### Database Operations
- Use the `db` instance for MongoDB operations
- Always handle errors appropriately
- Use ObjectId for MongoDB document IDs

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test API endpoints thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.