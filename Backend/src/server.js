
const path = require("path");

require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Connect to MongoDB before accepting requests
    await connectDB();

    const server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Baikology API running on port ${PORT}`);
    });

    process.on("SIGTERM", () => {
      server.close(() => {
        console.log("Baikology API gracefully closed");
        process.exit(0);
      });
    });

    process.on("SIGINT", () => {
      server.close(() => {
        console.log("Baikology API gracefully closed");
        process.exit(0);
      });
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
