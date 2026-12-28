import { MongoClient, Db } from "mongodb";

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connectMongo(): Promise<Db | null> {
  if (db) return db;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn("MONGODB_URI is not set; skipping direct MongoClient connection.");
    return null;
  }

  try {
    if (!client) {
      client = new MongoClient(uri, { family: 4, serverSelectionTimeoutMS: 15000 });
    }
    await client.connect();
    db = client.db(process.env.MONGODB_DB_NAME || "shahbaz_tech_labs");
    console.log("MongoDB connected successfully");
    return db;
  } catch (err) {
    console.error("MongoDB connection error:", err);
    return null;
  }
}