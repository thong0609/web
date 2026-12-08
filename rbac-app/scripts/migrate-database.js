// Copy existing records and indexes to a NEW, EMPTY hosted database.
// Credentials are supplied via environment variables, never command arguments.
require("dotenv").config({ path: require("node:path").join(__dirname, "../backend/.env") });
const mongoose = require("mongoose");

async function migrate() {
  const sourceUri = process.env.MONGODB_SOURCE_URI || process.env.MONGODB_URI;
  const targetUri = process.env.MONGODB_TARGET_URI;
  if (!sourceUri || !targetUri) throw new Error("Set MONGODB_TARGET_URI and a source MONGODB_URI.");
  if (sourceUri === targetUri) throw new Error("Source and target must be different databases.");
  const source = mongoose.createConnection(sourceUri, { serverSelectionTimeoutMS: 10000 });
  const target = mongoose.createConnection(targetUri, { serverSelectionTimeoutMS: 10000 });
  try {
    await Promise.all([source.asPromise(), target.asPromise()]);
    const existing = await target.db.listCollections().toArray();
    if (existing.length) throw new Error("Target must be empty. No existing collections were changed.");
    const collections = await source.db.listCollections({ type: "collection" }).toArray();
    for (const { name } of collections) {
      const input = source.db.collection(name);
      const output = await target.db.createCollection(name);
      const indexes = await input.indexes();
      for (const { key, name: indexName, unique, sparse, expireAfterSeconds, partialFilterExpression, collation } of indexes) {
        if (indexName === "_id_") continue;
        const options = { name: indexName };
        for (const [key, value] of Object.entries({ unique, sparse, expireAfterSeconds, partialFilterExpression, collation })) {
          if (value !== undefined) options[key] = value;
        }
        await output.createIndex(key, options);
      }
      let batch = [];
      let count = 0;
      for await (const record of input.find()) {
        batch.push(record);
        if (batch.length === 500) {
          await output.insertMany(batch);
          count += batch.length;
          batch = [];
        }
      }
      if (batch.length) {
        await output.insertMany(batch);
        count += batch.length;
      }
      if (await output.countDocuments() !== count) throw new Error(`Count mismatch: ${name}`);
      console.log(`${name}: copied and verified ${count} records`);
    }
    console.log("Migration complete. Source data was preserved.");
  } finally {
    await Promise.all([source.close(), target.close()]);
  }
}

migrate().catch((error) => {
  // Avoid printing database URIs or credentials from driver error messages.
  console.error(`Migration failed (${error.name}). Check connectivity and ensure the target database is empty.`);
  process.exitCode = 1;
});
