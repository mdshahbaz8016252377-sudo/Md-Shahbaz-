import { MongoClient, Db } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is missing");
}

const client = new MongoClient(uri);

let db: Db | null = null;

export async function connectMongo(): Promise<Db> {
  if (db) return db;

  await client.connect();

  db = client.db(
    process.env.MONGODB_DB_NAME || "shahbaz_tech_labs"
  );

  console.log("MongoDB connected successfully");

  return db;
}