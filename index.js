import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MongoClient, ObjectId } from "mongodb";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8081;
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-me";
const TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRE_MINUTES || "60m";

const { MONGO_URI, DB_NAME, USERS_COLLECTION, PETS_COLLECTION } = process.env;

let db;

async function initDB() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  db = client.db(DB_NAME);
  console.log("✅ MongoDB connected");
}

app.use(cors());
app.use(express.json());

const authenticateToken = (req, res, next) => {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "No token provided" });
  
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ error: "Invalid token" });
    req.userId = decoded.userId;
    next();
  });
};

app.get("/", (req, res) => res.json({ message: "Virtual Pet API is running" }));

// SIGNUP
app.post("/signup", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Username and password required" });
    if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

    const usersCollection = db.collection(USERS_COLLECTION);
    if (await usersCollection.findOne({ username })) {
      return res.status(409).json({ error: "Username already exists" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const result = await usersCollection.insertOne({
      username,
      password: hashed,
      petNicknames: [],
      createdAt: new Date(),
    });

    res.status(201).json({ message: "User created successfully", userId: result.insertedId.toString() });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// LOGIN
app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Username and password required" });

    const usersCollection = db.collection(USERS_COLLECTION);
    const user = await usersCollection.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ userId: user._id.toString() }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
    res.json({ token, userId: user._id.toString(), username: user.username });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// GET USER PROFILE
app.get("/user", authenticateToken, async (req, res) => {
  try {
    const usersCollection = db.collection(USERS_COLLECTION);
    const user = await usersCollection.findOne({ _id: new ObjectId(req.userId) });
    if (!user) return res.status(404).json({ error: "User not found" });

    res.json({
      userId: user._id.toString(),
      username: user.username,
      petNicknames: user.petNicknames || [],
      createdAt: user.createdAt?.toISOString() || null,
    });
  } catch (error) {
    console.error("Get user error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// CHANGE PASSWORD
app.patch("/user/password", authenticateToken, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) return res.status(400).json({ error: "Old and new passwords are required" });
    if (newPassword.length < 6) return res.status(400).json({ error: "New password must be at least 6 characters" });

    const usersCollection = db.collection(USERS_COLLECTION);
    const user = await usersCollection.findOne({ _id: new ObjectId(req.userId) });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!(await bcrypt.compare(oldPassword, user.password))) {
      return res.status(401).json({ error: "Old password is incorrect" });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await usersCollection.updateOne({ _id: new ObjectId(req.userId) }, { $set: { password: hashed } });
    res.json({ message: "Password updated" });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// UPDATE PET NICKNAME
app.put("/user/pet-nickname", authenticateToken, async (req, res) => {
  try {
    const { petId, nickname } = req.body;
    if (petId === undefined || nickname === undefined) {
      return res.status(400).json({ error: "petId and nickname are required" });
    }

    const usersCollection = db.collection(USERS_COLLECTION);
    const user = await usersCollection.findOne({ _id: new ObjectId(req.userId) });
    if (!user) return res.status(404).json({ error: "User not found" });

    const petNicknames = user.petNicknames || [];
    const idx = petNicknames.findIndex((p) => p.petId === petId);
    if (idx > -1) {
      petNicknames[idx].nickname = nickname;
    } else {
      petNicknames.push({ petId, nickname });
    }

    await usersCollection.updateOne(
      { _id: new ObjectId(req.userId) },
      { $set: { petNicknames } }
    );
    res.json({ message: "Pet nickname updated", petNicknames });
  } catch (error) {
    console.error("Update pet nickname error:", error);
    res.status(500).json({ error: "Server error" });
  }
});



// ======== PETS ENDPOINTS ========

// GET ALL PETS
app.get("/pets", async (req, res) => {
  try {
    const pets = await db.collection(PETS_COLLECTION).find({}).toArray();
    res.json(pets);
  } catch (error) {
    console.error("Get pets error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// GET SINGLE PET BY ID
app.get("/pets/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const petsCollection = db.collection(PETS_COLLECTION);
    
    // Try numeric id first
    let pet = await petsCollection.findOne({ id: parseInt(id) });
    if (pet) return res.json(pet);

    // Try MongoDB ObjectId
    if (ObjectId.isValid(id)) {
      pet = await petsCollection.findOne({ _id: new ObjectId(id) });
      if (pet) return res.json(pet);
    }

    res.status(404).json({ error: "Pet not found" });
  } catch (error) {
    console.error("Get pet error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// SEED PETS (authenticated)
app.post("/pets/seed", authenticateToken, async (req, res) => {
  try {
    const petsCollection = db.collection(PETS_COLLECTION);
    const dataPath = path.resolve(process.cwd(), "..", "frontend", "public", "data.json");
    const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
    
    let pets = Array.isArray(data) ? data : data.pets || [];
    if (pets.length === 0) return res.status(400).json({ error: "No pets in data.json" });

    if (req.query.force === "true") {
      await petsCollection.deleteMany({});
    }

    const result = await petsCollection.insertMany(pets);
    res.json({ message: "Seeded successfully", insertedCount: result.insertedIds.length });
  } catch (error) {
    console.error("Seed error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// UPDATE PET (authenticated)
app.patch("/pets/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const petsCollection = db.collection(PETS_COLLECTION);
    
    let filter;
    if (ObjectId.isValid(id)) {
      filter = { _id: new ObjectId(id) };
    } else {
      filter = { id: parseInt(id) };
    }

    const result = await petsCollection.updateOne(filter, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: "Pet not found" });
    }

    res.json({ message: "Pet updated successfully" });
  } catch (error) {
    console.error("Update pet error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// CREATE NEW PET (authenticated)
app.post("/pets", authenticateToken, async (req, res) => {
  try {
    const newPet = req.body;
    if (!newPet || !newPet.name) {
      return res.status(400).json({ error: "Pet name is required" });
    }

    const petsCollection = db.collection(PETS_COLLECTION);
    const result = await petsCollection.insertOne(newPet);
    res.status(201).json({ 
      message: "Pet created successfully", 
      petId: result.insertedId.toString(),
      pet: { ...newPet, _id: result.insertedId }
    });
  } catch (error) {
    console.error("Create pet error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// START SERVER
(async () => {
  try {
    await initDB();
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  } catch (error) {
    console.error("Failed to start:", error);
    process.exit(1);
  }
})();
