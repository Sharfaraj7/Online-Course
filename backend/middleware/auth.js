import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Check whether the request contains a valid login token.
export async function checkLogin(req, res, next) {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "Please log in first." });
    }

    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decodedToken.userId).select("-password");

    if (!user) {
      return res.status(401).json({ message: "User not found." });
    }

    req.user = user;
    next();
  } catch (error) {
    return res
      .status(401)
      .json({ message: "Invalid or expired login. Please log in again." });
  }
}

// Check whether the logged-in user has the required role.
export function checkRole(requiredRole) {
  return function (req, res, next) {
    if (req.user.role !== requiredRole && req.user.role !== "admin") {
      return res.status(403).json({ message: "You do not have permission." });
    }

    next();
  };
}
import { MongoClient } from "mongodb";

const client = new MongoClient(
  "mongodb+srv://sarfarajmahamud_db_user:<db_password>@phhiring.je44xmx.mongodb.net/",
);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
