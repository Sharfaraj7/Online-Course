import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

import User from "./models/User.js";
import Course from "./models/Course.js";
import Enrollment from "./models/Enrollment.js";
import { checkLogin, checkRole } from "./middleware/auth.js";

dotenv.config();

const app = express();
// Find the current backend directory.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create uploads folder automatically if it doesn't exist.
const uploadDirectory = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

// Middleware: allow frontend requests and read JSON request data.
app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:3001"],
  }),
);
app.use(express.json());

const allowedFileTypes = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".ppt": ["application/vnd.ms-powerpoint"],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  ".txt": ["text/plain"],
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDirectory);
  },

  filename: function (req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();
    const uniqueName = crypto.randomUUID() + extension;

    cb(null, uniqueName);
  },
});

const upload = multer({
  storage: storage,

  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },

  fileFilter: function (req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowedMimeTypes = allowedFileTypes[extension];

    if (!allowedMimeTypes || !allowedMimeTypes.includes(file.mimetype)) {
      return cb(
        new Error(
          "Unsupported file type. Upload PDF, DOC, DOCX, PPT, PPTX or TXT.",
        ),
      );
    }

    cb(null, true);
  },
});

async function checkCourseInstructor(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);

    if (!course) {
      return res.status(404).json({
        message: "Course not found.",
      });
    }

    if (
      req.user.role !== "admin" &&
      course.instructor.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: "You cannot modify this course.",
      });
    }

    req.course = course;
    next();
  } catch (error) {
    res.status(500).json({
      message: "Could not verify course ownership.",
    });
  }
}

// Simple test route.
app.get("/", (req, res) => {
  res.send("CourseHub backend is running!");
});

// ---------------- PROTECTED MATERIAL DOWNLOAD ----------------

app.get("/api/materials/:filename", checkLogin, async (req, res) => {
  try {
    const filename = req.params.filename;

    // Only accept generated UUID filenames with approved extensions.
    if (!/^[0-9a-f-]{36}\.(pdf|doc|docx|ppt|pptx|txt)$/i.test(filename)) {
      return res.status(400).json({
        message: "Invalid document filename.",
      });
    }

    const course = await Course.findOne({
      "materials.fileUrl": `/api/materials/${filename}`,
    });

    if (!course) {
      return res.status(404).json({
        message: "Document not found.",
      });
    }

    const isInstructor =
      course.instructor.toString() === req.user._id.toString();

    const isAdmin = req.user.role === "admin";

    const isEnrolled = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
    });

    if (!isInstructor && !isAdmin && !isEnrolled) {
      return res.status(403).json({
        message: "Enroll in this course to access its materials.",
      });
    }

    const material = course.materials.find(
      (item) => item.fileUrl === `/api/materials/${filename}`,
    );

    const filePath = path.join(uploadDirectory, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "The stored document is missing.",
      });
    }

    res.download(filePath, material.originalName);
  } catch (error) {
    console.error("Document download error:", error);

    res.status(500).json({
      message: "Could not download document.",
    });
  }
});

// ---------------- AUTHENTICATION ----------------

// Register a new student or instructor.
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Please fill in all fields." });
    }

    if (password.length < 8) {
      return res
        .status(400)
        .json({ message: "Password must contain at least 8 characters." });
    }

    if (role !== "student" && role !== "instructor") {
      return res.status(400).json({ message: "Choose Student or Instructor." });
    }

    const oldUser = await User.findOne({ email });

    if (oldUser) {
      return res
        .status(400)
        .json({ message: "This email is already registered." });
    }

    // Never save a plain-text password in the database.
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role,
    });

    await newUser.save();

    res.status(201).json({ message: "Account created. Please log in." });
  } catch (error) {
    console.error("Registration error:", error);

    res.status(500).json({
      message: "Registration failed.",
      error: error.message,
    });
  }
});

// Log in an existing user.
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res
        .status(400)
        .json({ message: "Email or password is incorrect." });
    }

    const passwordIsCorrect = await bcrypt.compare(password, user.password);

    if (!passwordIsCorrect) {
      return res
        .status(400)
        .json({ message: "Email or password is incorrect." });
    }

    // Create a signed token. The frontend sends it with later requests.
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    res.json({
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed." });
  }
});

// ---------------- COURSES ----------------

// Anyone can see the published course list.
app.get("/api/courses", async (req, res) => {
  try {
    const courses = await Course.find().populate("instructor", "name");
    res.json(courses);
  } catch (error) {
    res.status(500).json({ message: "Could not load courses." });
  }
});

// Only instructors and admins can create courses.
app.post(
  "/api/courses",
  checkLogin,
  async (req, res, next) => {
    if (req.user.role !== "instructor" && req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "Only instructors can create courses." });
    }

    next();
  },
  async (req, res) => {
    try {
      const { title, description, category, price } = req.body;

      if (!title || !description) {
        return res
          .status(400)
          .json({ message: "Title and description are required." });
      }

      const course = new Course({
        title,
        description,
        category: category || "General",
        price: Number(price) || 0,
        instructor: req.user._id,
      });

      await course.save();

      res.status(201).json({ message: "Course created.", course });
    } catch (error) {
      res.status(500).json({ message: "Could not create course." });
    }
  },
);

// ---------------- COURSE DOCUMENT UPLOADS ----------------

// Handle Multer errors without returning an HTML error page.
function uploadDocument(req, res, next) {
  upload.single("document")(req, res, function (error) {
    if (error) {
      return res.status(400).json({
        message: error.message || "File upload failed.",
      });
    }

    next();
  });
}

// Instructor or admin uploads a document to a course.
app.post(
  "/api/courses/:courseId/materials",
  checkLogin,
  checkCourseInstructor,
  uploadDocument,
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: "Please select a document.",
        });
      }

      const material = {
        title: req.body.title?.trim() || req.file.originalname,
        originalName: req.file.originalname,
        fileUrl: `/api/materials/${req.file.filename}`,
        fileType: req.file.mimetype,
        fileSize: req.file.size,
      };

      req.course.materials.push(material);

      await req.course.save();

      res.status(201).json({
        message: "Document uploaded successfully.",
        material: req.course.materials[req.course.materials.length - 1],
      });
    } catch (error) {
      // Remove the uploaded file if saving to MongoDB fails.
      if (req.file) {
        fs.unlink(req.file.path, () => {});
      }

      console.error("Document upload error:", error);

      res.status(500).json({
        message: "Could not save document information.",
      });
    }
  },
);

// ---------------- ENROLLMENT / CHECKOUT ----------------

// A student enrolls in a course.
app.post(
  "/api/enrollments",
  checkLogin,
  checkRole("student"),
  async (req, res) => {
    try {
      const { courseId } = req.body;

      const course = await Course.findById(courseId);

      if (!course) {
        return res.status(404).json({ message: "Course not found." });
      }

      const alreadyEnrolled = await Enrollment.findOne({
        student: req.user._id,
        course: courseId,
      });

      if (alreadyEnrolled) {
        return res.status(400).json({ message: "You are already enrolled." });
      }

      // Demo checkout only. No real money is collected.
      const enrollment = new Enrollment({
        student: req.user._id,
        course: courseId,
        amount: course.price,
        status: course.price === 0 ? "free" : "demo-confirmed",
      });

      await enrollment.save();

      res.status(201).json({ message: "Enrollment successful!", enrollment });
    } catch (error) {
      res.status(500).json({ message: "Enrollment failed." });
    }
  },
);

// Student sees their own enrolled courses.
app.get(
  "/api/my-courses",
  checkLogin,
  checkRole("student"),
  async (req, res) => {
    try {
      const myCourses = await Enrollment.find({ student: req.user._id })
        .populate("course")
        .sort({ _id: -1 });

      res.json(myCourses);
    } catch (error) {
      res.status(500).json({ message: "Could not load your courses." });
    }
  },
);

// Instructor sees students enrolled in courses created by that instructor.
app.get("/api/instructor/students", checkLogin, async (req, res) => {
  try {
    if (req.user.role !== "instructor" && req.user.role !== "admin") {
      return res.status(403).json({ message: "Instructor access only." });
    }

    let myCourses;

    if (req.user.role === "admin") {
      myCourses = await Course.find().select("_id");
    } else {
      myCourses = await Course.find({ instructor: req.user._id }).select("_id");
    }

    const courseIds = myCourses.map((course) => course._id);

    const enrolledStudents = await Enrollment.find({
      course: { $in: courseIds },
    })
      .populate("student", "name email")
      .populate("course", "title");

    res.json(enrolledStudents);
  } catch (error) {
    res.status(500).json({ message: "Could not load enrolled students." });
  }
});

// Admin sees simple platform totals.
app.get(
  "/api/admin/overview",
  checkLogin,
  checkRole("admin"),
  async (req, res) => {
    try {
      const students = await User.countDocuments({ role: "student" });
      const instructors = await User.countDocuments({ role: "instructor" });
      const courses = await Course.countDocuments();
      const enrollments = await Enrollment.countDocuments();

      res.json({ students, instructors, courses, enrollments });
    } catch (error) {
      res.status(500).json({ message: "Could not load admin overview." });
    }
  },
);

// Start only after MongoDB connects successfully.
async function startServer() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB.");

    const PORT = process.env.PORT || 4000;

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.log("Could not connect to MongoDB:", error.message);
  }
}

startServer();
