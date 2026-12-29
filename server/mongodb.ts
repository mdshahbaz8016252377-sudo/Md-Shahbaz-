import mongoose from "mongoose";

export async function connectMongo() {
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    return mongoose.connection.db;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn("MONGODB_URI is not set; skipping MongoDB connection.");
    return null;
  }

  try {
    await mongoose.connect(uri, {
      family: 4,
      serverSelectionTimeoutMS: 15000,
      dbName: process.env.MONGODB_DB_NAME || "shahbaz_tech_labs",
    });
    console.log("MongoDB connected successfully");
    return mongoose.connection.db ?? null;
  } catch (err) {
    console.error("MongoDB connection error:", err);
    return null;
  }
}