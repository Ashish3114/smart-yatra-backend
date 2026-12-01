require("dotenv").config();

const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI =
  process.env.MONGO_URI ||
  (process.env.NODE_ENV === "production"
    ? ""
    : "mongodb://127.0.0.1:27017/smartyatra");

const JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === "production"
    ? ""
    : "smart-yatra-demo-secret-change-me");

if (process.env.NODE_ENV === "production" && (!MONGO_URI || !JWT_SECRET)) {
  throw new Error("Production requires MONGO_URI and JWT_SECRET environment variables.");
}

// Existing JSON files (kept for safe migration)
const DATA_DIR = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const REVIEWS_FILE = path.join(DATA_DIR, "reviews.json");
const SUBS_FILE = path.join(DATA_DIR, "subscriptions.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

for (const file of [USERS_FILE, REVIEWS_FILE, SUBS_FILE]) {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, "[]");
  }
}

// Middleware
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// Read old JSON data for migration
function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error("Could not read:", file, error.message);
    return [];
  }
}

// =====================================
// MONGODB MODELS
// =====================================

const userSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  passwordHash: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const reviewSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  place: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now }
});

const subscriptionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true },
  plan: { type: String, enum: ["basic", "premium"], required: true },
  status: { type: String, default: "active" },
  createdAt: { type: Date, default: Date.now }
});

// SAVED DESTINATIONS MODEL

const savedDestinationSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true },
  name: { type: String, required: true },
  location: { type: String, required: true },
  category: { type: String, required: true },
  imageUrl: { type: String, default: "" },
  description: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});

savedDestinationSchema.index(
  { userId: 1, name: 1, location: 1 },
  { unique: true }
);

const User = mongoose.model("User", userSchema, "users");
const Review = mongoose.model("Review", reviewSchema, "reviews");
const Subscription = mongoose.model(
  "Subscription",
  subscriptionSchema,
  "subscriptions"
);

const SavedDestination = mongoose.model(
  "SavedDestination",
  savedDestinationSchema,
  "savedDestinations"
);
// MY TRIPS MODEL

const tripSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true },

  destination: { type: String, required: true },
  days: { type: Number, required: true },
  budget: { type: Number, required: true },
  interests: { type: String, default: "" },

  itinerary: [
    {
      _id: false,
      title: { type: String, required: true },
      morning: { type: String, required: true },
      afternoon: { type: String, required: true },
      evening: { type: String, required: true }
    }
  ],

  createdAt: { type: Date, default: Date.now }
});

const Trip = mongoose.model(
  "Trip",
  tripSchema,
  "trips"
);

// =====================================
// JWT FUNCTIONS AND AUTHENTICATION
// =====================================

function tokenFor(user) {
  return jwt.sign(
    {
      id: user._id,
      name: user.name,
      email: user.email
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ")
    ? header.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      message: "Please login first."
    });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Session expired. Please login again."
    });
  }
}

// =====================================
// JSON DATA MIGRATION
// =====================================

async function migrateJSON(Model, file, transform) {
  const existingCount = await Model.countDocuments();

  if (existingCount > 0) {
    console.log(
      `${Model.modelName}: MongoDB already has records. Skipping migration.`
    );
    return;
  }

  const records = readJSON(file);

  if (!records.length) {
    console.log(`${Model.modelName}: No old records to import.`);
    return;
  }

  const documents = records.map(transform);
  await Model.insertMany(documents);

  console.log(
    `${Model.modelName}: Imported ${documents.length} old records.`
  );
}

async function migrateOldData() {
  await migrateJSON(User, USERS_FILE, (user) => ({
    _id: String(user.id || crypto.randomUUID()),
    name: user.name,
    email: String(user.email).trim().toLowerCase(),
    passwordHash: user.passwordHash,
    createdAt: user.createdAt
      ? new Date(user.createdAt)
      : new Date()
  }));

  await migrateJSON(Review, REVIEWS_FILE, (review) => ({
    _id: String(review.id || crypto.randomUUID()),
    userId: String(review.userId),
    userName: review.userName,
    place: review.place,
    rating: Number(review.rating),
    comment: review.comment,
    createdAt: review.createdAt
      ? new Date(review.createdAt)
      : new Date()
  }));

  await migrateJSON(Subscription, SUBS_FILE, (subscription) => ({
    _id: String(subscription.id || crypto.randomUUID()),
    userId: String(subscription.userId),
    plan: subscription.plan,
    status: subscription.status || "active",
    createdAt: subscription.createdAt
      ? new Date(subscription.createdAt)
      : new Date()
  }));
}

// =====================================
// REGISTER API
// =====================================

app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required."
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters."
      });
    }

    const normalized = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalized });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }

    const user = await User.create({
      _id: crypto.randomUUID(),
      name: String(name).trim(),
      email: normalized,
      passwordHash: await bcrypt.hash(password, 10)
    });

    res.json({
      message: "Registration successful.",
      token: tokenFor(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }

    console.error("Registration error:", error);
    res.status(500).json({ message: "Registration failed." });
  }
});

// =====================================
// LOGIN API
// =====================================

app.post("/api/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    res.json({
      message: "Login successful.",
      token: tokenFor(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed." });
  }
});

// =====================================
// CURRENT USER API
// =====================================

app.get("/api/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(
      "_id name email"
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    res.status(500).json({ message: "Could not fetch profile." });
  }
});

// =====================================
// SAVED DESTINATIONS APIs
// =====================================

// GET SAVED DESTINATIONS
app.get("/api/saved-destinations", auth, async (req, res) => {
  try {
    const destinations = await SavedDestination.find({
      userId: req.user.id
    }).sort({ createdAt: -1 });

    res.json(destinations);
  } catch (error) {
    console.error("Fetch saved destinations error:", error);
    res.status(500).json({
      message: "Could not fetch saved destinations."
    });
  }
});

// ADD SAVED DESTINATION
app.post("/api/saved-destinations", auth, async (req, res) => {
  try {
    const {
      name,
      location,
      category,
      imageUrl,
      description
    } = req.body;

    if (
      typeof name !== "string" || !name.trim() ||
      typeof location !== "string" || !location.trim() ||
      typeof category !== "string" || !category.trim()
    ) {
      return res.status(400).json({
        message: "Name, location and category are required."
      });
    }

    const destination = await SavedDestination.findOneAndUpdate(
      {
        userId: req.user.id,
        name: name.trim(),
        location: location.trim()
      },
      {
        $setOnInsert: {
          _id: crypto.randomUUID(),
          userId: req.user.id,
          name: name.trim(),
          location: location.trim(),
          category: category.trim(),
          imageUrl: typeof imageUrl === "string" ? imageUrl : "",
          description: typeof description === "string" ? description : ""
        }
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    res.status(200).json({
      message: "Destination saved successfully.",
      destination
    });
  } catch (error) {
    console.error("Save destination error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This destination is already saved."
      });
    }

    res.status(500).json({
      message: "Could not save destination."
    });
  }
});

// DELETE SAVED DESTINATION
app.delete("/api/saved-destinations/:id", auth, async (req, res) => {
  try {
    const destination = await SavedDestination.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!destination) {
      return res.status(404).json({
        message: "Saved destination not found."
      });
    }

    res.json({
      message: "Destination removed successfully."
    });
  } catch (error) {
    console.error("Delete destination error:", error);
    res.status(500).json({
      message: "Could not remove destination."
    });
  }
});

// =====================================
 // MY TRIPS APIs
 // =====================================

// GET MY TRIPS
app.get("/api/trips", auth, async (req, res) => {
  try {
    const trips = await Trip.find({
      userId: req.user.id
    }).sort({ createdAt: -1 });

    res.json(trips);
  } catch (error) {
    console.error("Fetch trips error:", error);
    res.status(500).json({
      message: "Could not fetch trips."
    });
  }
});

// SAVE A TRIP
app.post("/api/trips", auth, async (req, res) => {
  try {
    const {
      destination,
      days,
      budget,
      interests,
      itinerary
    } = req.body;

    const dayCount = Number(days);
    const budgetAmount = Number(budget);

    if (
      typeof destination !== "string" ||
      !destination.trim() ||
      !Number.isInteger(dayCount) ||
      dayCount < 1 ||
      dayCount > 14 ||
      !Number.isFinite(budgetAmount) ||
      budgetAmount < 0 ||
      !Array.isArray(itinerary) ||
      itinerary.length !== dayCount
    ) {
      return res.status(400).json({
        message: "Please provide valid trip details and itinerary."
      });
    }

    const validItinerary = itinerary.every(day =>
      day &&
      typeof day.title === "string" &&
      typeof day.morning === "string" &&
      typeof day.afternoon === "string" &&
      typeof day.evening === "string"
    );

    if (!validItinerary) {
      return res.status(400).json({
        message: "Invalid itinerary details."
      });
    }

    const trip = await Trip.create({
      _id: crypto.randomUUID(),
      userId: req.user.id,
      destination: destination.trim(),
      days: dayCount,
      budget: budgetAmount,
      interests: typeof interests === "string" ? interests.trim() : "",
      itinerary
    });

    res.status(201).json({
      message: "Trip saved successfully.",
      trip
    });
  } catch (error) {
    console.error("Save trip error:", error);
    res.status(500).json({
      message: "Could not save trip."
    });
  }
});
// UPDATE A TRIP
app.put("/api/trips/:id", auth, async (req, res) => {
  try {
    const {
      destination,
      days,
      budget,
      interests,
      itinerary
    } = req.body;

    const dayCount = Number(days);
    const budgetAmount = Number(budget);

    // Validate trip details
    if (
      typeof destination !== "string" ||
      !destination.trim() ||
      !Number.isInteger(dayCount) ||
      dayCount < 1 ||
      dayCount > 14 ||
      !Number.isFinite(budgetAmount) ||
      budgetAmount < 0 ||
      !Array.isArray(itinerary) ||
      itinerary.length !== dayCount
    ) {
      return res.status(400).json({
        message: "Please provide valid trip details and itinerary."
      });
    }

    // Validate itinerary
    const validItinerary = itinerary.every(day =>
      day &&
      typeof day.title === "string" &&
      typeof day.morning === "string" &&
      typeof day.afternoon === "string" &&
      typeof day.evening === "string"
    );

    if (!validItinerary) {
      return res.status(400).json({
        message: "Invalid itinerary details."
      });
    }

    // Find trip belonging to logged-in user
    const trip = await Trip.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found."
      });
    }

    // Update trip details
    trip.destination = destination.trim();
    trip.days = dayCount;
    trip.budget = budgetAmount;
    trip.interests =
      typeof interests === "string" ? interests.trim() : "";
    trip.itinerary = itinerary;

    await trip.save();

    res.json({
      message: "Trip updated successfully.",
      trip
    });

  } catch (error) {
    console.error("Update trip error:", error);

    res.status(500).json({
      message: "Could not update trip."
    });
  }
});

// DELETE A TRIP
app.delete("/api/trips/:id", auth, async (req, res) => {
  try {
    const trip = await Trip.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found."
      });
    }

    res.json({
      message: "Trip deleted successfully."
    });
  } catch (error) {
    console.error("Delete trip error:", error);
    res.status(500).json({
      message: "Could not delete trip."
    });
  }
});

// =====================================
// REVIEWS APIs
// =====================================

// GET REVIEWS API
app.get("/api/reviews", async (req, res) => {
  try {
    const reviews = await Review.find().sort({ createdAt: -1 });
    res.json(reviews);
  } catch (error) {
    res.status(500).json({ message: "Could not fetch reviews." });
  }
});

// POST REVIEW API
app.post("/api/reviews", auth, async (req, res) => {
  try {
    const { place, rating, comment } = req.body;
    const r = Number(rating);

    if (
      !place ||
      !comment ||
      !Number.isFinite(r) ||
      r < 1 ||
      r > 5
    ) {
      return res.status(400).json({
        message: "Place, rating and comment are required."
      });
    }

    const review = await Review.create({
      _id: crypto.randomUUID(),
      userId: req.user.id,
      userName: req.user.name,
      place: String(place).trim(),
      rating: r,
      comment: String(comment).trim().slice(0, 500)
    });

    res.json({
      message: "Review published.",
      review
    });
  } catch (error) {
    console.error("Review error:", error);
    res.status(500).json({ message: "Could not publish review." });
  }
});

// =====================================
// SUBSCRIPTION API
// =====================================

app.post("/api/subscribe", auth, async (req, res) => {
  try {
    const { plan } = req.body;
    const allowed = ["basic", "premium"];

    if (!allowed.includes(plan)) {
      return res.status(400).json({
        message: "Invalid plan."
      });
    }

    const subscription = await Subscription.create({
      _id: crypto.randomUUID(),
      userId: req.user.id,
      plan,
      status: "active"
    });

    res.json({
      message: `${
        plan === "premium" ? "Premium" : "Basic"
      } subscription activated for demo.`,
      subscription
    });
  } catch (error) {
    console.error("Subscription error:", error);
    res.status(500).json({
      message: "Could not create subscription."
    });
  }
});

// =====================================
// TRANSLATION PHRASEBOOK
// =====================================

const phrasebook = {
  "hello": "à¤¨à¤®à¤¸à¥à¤¤à¥‡",
  "hi": "à¤¨à¤®à¤¸à¥à¤¤à¥‡",
  "good morning": "à¤¸à¥à¤ªà¥à¤°à¤­à¤¾à¤¤",
  "thank you": "à¤§à¤¨à¥à¤¯à¤µà¤¾à¤¦",
  "please": "à¤•à¥ƒà¤ªà¤¯à¤¾",
  "where is the temple": "à¤®à¤‚à¤¦à¤¿à¤° à¤•à¤¹à¤¾à¤ à¤¹à¥ˆ?",
  "where is the hotel": "à¤¹à¥‹à¤Ÿà¤² à¤•à¤¹à¤¾à¤ à¤¹à¥ˆ?",
  "how much": "à¤•à¤¿à¤¤à¤¨à¤¾ à¤¹à¥ˆ?",
  "how much does it cost": "à¤‡à¤¸à¤•à¥€ à¤•à¥€à¤®à¤¤ à¤•à¤¿à¤¤à¤¨à¥€ à¤¹à¥ˆ?",
  "i need a taxi": "à¤®à¥à¤à¥‡ à¤Ÿà¥ˆà¤•à¥à¤¸à¥€ à¤šà¤¾à¤¹à¤¿à¤",
  "help me": "à¤®à¥‡à¤°à¥€ à¤®à¤¦à¤¦ à¤•à¥€à¤œà¤¿à¤",
  "water": "à¤ªà¤¾à¤¨à¥€",
  "food": "à¤–à¤¾à¤¨à¤¾",
  "toilet": "à¤¶à¥Œà¤šà¤¾à¤²à¤¯",
  "hospital": "à¤…à¤¸à¥à¤ªà¤¤à¤¾à¤²",
  "police": "à¤ªà¥à¤²à¤¿à¤¸",
  "i am lost": "à¤®à¥ˆà¤‚ à¤°à¤¾à¤¸à¥à¤¤à¤¾ à¤­à¤Ÿà¤• à¤—à¤¯à¤¾ à¤¹à¥‚à¤",
  "take me to vrindavan": "à¤®à¥à¤à¥‡ à¤µà¥ƒà¤‚à¤¦à¤¾à¤µà¤¨ à¤²à¥‡ à¤šà¤²à¤¿à¤",
  "take me to mathura": "à¤®à¥à¤à¥‡ à¤®à¤¥à¥à¤°à¤¾ à¤²à¥‡ à¤šà¤²à¤¿à¤",
  "radhe radhe": "à¤°à¤¾à¤§à¥‡ à¤°à¤¾à¤§à¥‡"
};
// =====================================
// DYNAMIC DESTINATION SEARCH API
// OpenStreetMap + Nominatim
// =====================================

app.get("/api/places/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();
    const category = String(req.query.category || "all").toLowerCase();

    if (!query || query.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter at least 2 characters."
      });
    }

    const categoryFilters = {
      all: "",
      temples: [
        "amenity=place_of_worship",
        "building=temple"
      ].join("|"),
      hotels: "tourism=hotel",
      restaurants: "amenity=restaurant"
    };

    if (!Object.prototype.hasOwnProperty.call(categoryFilters, category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category."
      });
    }

    const params = new URLSearchParams({
      q: query,
      format: "jsonv2",
      addressdetails: "1",
      limit: "15",
      "accept-language": "en"
    });

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        headers: {
          "User-Agent": "SmartYatra/1.0 (travel discovery app)"
        }
      }
    );

    if (!response.ok) {
      throw new Error(`OpenStreetMap error: ${response.status}`);
    }

    const data = await response.json();

    let places = data.map((place) => ({
      id: String(place.place_id),
      name: place.name || place.display_name.split(",")[0],
      address: place.display_name,
      latitude: Number(place.lat),
      longitude: Number(place.lon),
      category: place.type || place.class,
      mapUrl: `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`
    }));

    const categoryKeywords = {
      temples: ["temple", "place_of_worship", "shrine"],
      hotels: ["hotel", "guest_house", "hostel"],
      restaurants: ["restaurant", "cafe", "fast_food"]
    };

    if (category !== "all") {
      places = places.filter((place) =>
        categoryKeywords[category].some((keyword) =>
          place.category.toLowerCase().includes(keyword)
        )
      );
    }

    res.json({
      success: true,
      count: places.length,
      places
    });

  } catch (error) {
    console.error("Destination search error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to search destinations right now."
    });
  }
});
// =====================================
// TRANSLATION API
// =====================================

app.post("/api/translate", async (req, res) => {
  const text = String(req.body.text || "").trim();
  const from = String(req.body.from || "en");
  const to = String(req.body.to || "hi");

  if (!text) {
    return res.status(400).json({
      message: "Enter text to translate."
    });
  }

  if (from === to) {
    return res.json({
      translated: text,
      source: "same-language"
    });
  }

  try {
    const url =
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(from)}|${encodeURIComponent(to)}`;

    const response = await fetch(url);
    const data = await response.json();
    const translated = data?.responseData?.translatedText;

    if (translated) {
      return res.json({
        translated,
        source: "MyMemory"
      });
    }
  } catch (error) {
    // Use the offline phrasebook below.
  }

  const key = text.toLowerCase();

  if (from === "en" && to === "hi" && phrasebook[key]) {
    return res.json({
      translated: phrasebook[key],
      source: "offline phrasebook"
    });
  }

  res.json({
    translated: "Translation service is temporarily unavailable. Please try again.",
    source: "fallback"
  });
});

// =====================================
// FRONTEND ROUTE
// =====================================

app.get("*splat", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// =====================================
// CONNECT DATABASE AND START SERVER
// =====================================

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);

    console.log("MongoDB connected successfully!");
    console.log("Database:", mongoose.connection.name);

    // Ensure model indexes are ready before migration.
    await Promise.all([
      User.init(),
      Review.init(),
      Subscription.init(),
      SavedDestination.init(),
      Trip.init()
    ]);

    await migrateOldData();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Smart Yatra running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
