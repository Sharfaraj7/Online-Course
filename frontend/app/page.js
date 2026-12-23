"use client";

import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function HomePage() {
  // These variables store information while the page is open.
  const [user, setUser] = useState(null);
  const [courses, setCourses] = useState([]);
  const [myCourses, setMyCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [adminStats, setAdminStats] = useState(null);

  const [message, setMessage] = useState("");
  const [formType, setFormType] = useState("login");
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");

  const [courseTitle, setCourseTitle] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [courseCategory, setCourseCategory] = useState("General");
  const [coursePrice, setCoursePrice] = useState("0");

  // Send a request to the backend.
  // If a token exists, send it so the backend knows who is logged in.
  async function callApi(path, method = "GET", body = null) {
    const token = localStorage.getItem("coursehubToken");

    const options = {
      method: method,
      headers: {
        "Content-Type": "application/json",
      },
    };

    if (token) {
      options.headers.Authorization = "Bearer " + token;
    }

    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(API + path, options);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong.");
    }

    return data;
  }

  // Load the course list from MongoDB through the backend.
  async function loadCourses() {
    try {
      const data = await callApi("/api/courses");
      setCourses(data);
    } catch (error) {
      setMessage(error.message);
    }
  }

  // Load the information that belongs to the logged-in role.
  async function loadDashboard(currentUser) {
    if (!currentUser) return;

    try {
      if (currentUser.role === "student") {
        const data = await callApi("/api/my-courses");
        setMyCourses(data);
      }

      if (currentUser.role === "instructor") {
        const data = await callApi("/api/instructor/students");
        setStudents(data);
      }

      if (currentUser.role === "admin") {
        const stats = await callApi("/admin/overview");
        setAdminStats(stats);

        const data = await callApi("/instructor/students");
        setStudents(data);
      }
    } catch (error) {
      setMessage(error.message);
    }
  }

  // Run when the page first opens.
  useEffect(() => {
    loadCourses();

    const savedUser = localStorage.getItem("coursehubUser");

    if (savedUser) {
      const userObject = JSON.parse(savedUser);
      setUser(userObject);
      loadDashboard(userObject);
    }
  }, []);

  // Register or log in.
  async function handleAccountSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (formType === "register") {
        await callApi("/api/register", "POST", {
          name: name,
          email: email,
          password: password,
          role: role,
        });

        setMessage("Account created! Now log in.");
        setFormType("login");
      } else {
        const data = await callApi("/api/login", "POST", {
          email: email,
          password: password,
        });

        localStorage.setItem("coursehubToken", data.token);
        localStorage.setItem("coursehubUser", JSON.stringify(data.user));

        setUser(data.user);
        setMessage("Welcome, " + data.user.name + "!");
        loadDashboard(data.user);
      }
    } catch (error) {
      setMessage(error.message);
    }

    setLoading(false);
  }

  // Log out and remove saved login information.
  function logout() {
    localStorage.removeItem("coursehubToken");
    localStorage.removeItem("coursehubUser");

    setUser(null);
    setMyCourses([]);
    setStudents([]);
    setAdminStats(null);
    setMessage("You have logged out.");
  }

  // Instructor creates a new course.
  async function createCourse(event) {
    event.preventDefault();
    setLoading(true);

    try {
      await callApi("/api/courses", "POST", {
        title: courseTitle,
        description: courseDescription,
        category: courseCategory,
        price: Number(coursePrice),
      });

      setCourseTitle("");
      setCourseDescription("");
      setCourseCategory("General");
      setCoursePrice("0");

      setMessage("Course created successfully!");
      loadCourses();
    } catch (error) {
      setMessage(error.message);
    }

    setLoading(false);
  }

  // Student enrolls in a course.
  async function enroll(course) {
    if (!user) {
      setMessage("Please log in as a student first.");
      return;
    }

    if (user.role !== "student") {
      setMessage("Only students can enroll in courses.");
      return;
    }

    const answer = window.confirm(
      "Confirm enrollment in " +
        course.title +
        "? This is a demo checkout; no payment will be taken.",
    );

    if (!answer) return;

    try {
      await callApi("/api/enrollments", "POST", { courseId: course._id });
      setMessage("You have successfully enrolled!");
      const updatedCourses = await callApi("/api/my-courses");
      setMyCourses(updatedCourses);
    } catch (error) {
      setMessage(error.message);
    }
  }

  // Check if the current student is already enrolled.
  function isEnrolled(courseId) {
    return myCourses.some(
      (item) => item.course && item.course._id === courseId,
    );
  }

  return (
    <main>
      <header style={{ background: "#171b35", color: "white" }}>
        <div
          className="container"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>CourseHub</h2>
            <small>Learn something new every day</small>
          </div>

          {user ? (
            <div>
              <span>
                {user.name} ({user.role}){" "}
              </span>
              <button className="button" onClick={logout}>
                Log out
              </button>
            </div>
          ) : (
            <span>Welcome!</span>
          )}
        </div>
      </header>

      <div className="container">
        <section style={{ padding: "30px 0" }}>
          <h1 style={{ fontSize: 42, marginBottom: 8 }}>
            Find a course. Build your future.
          </h1>
          <p className="muted">Explore courses and learn from instructors.</p>
        </section>

        {message && (
          <div className="card" style={{ color: "#4338ca" }}>
            {message}
          </div>
        )}

        {/* Show login and registration form when nobody is logged in. */}
        {!user && (
          <section className="card" style={{ maxWidth: 480 }}>
            <div style={{ display: "flex", gap: 10, marginBottom: 15 }}>
              <button className="button" onClick={() => setFormType("login")}>
                Login
              </button>
              <button
                className="button"
                onClick={() => setFormType("register")}
              >
                Register
              </button>
            </div>

            <h2>
              {formType === "login"
                ? "Login to your account"
                : "Create an account"}
            </h2>

            <form onSubmit={handleAccountSubmit}>
              {formType === "register" && (
                <>
                  <label>Your name</label>
                  <input
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </>
              )}

              <label>Email</label>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <label>Password (minimum 8 characters)</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength="8"
                required
              />

              {formType === "register" && (
                <>
                  <label>Register as</label>
                  <select
                    className="input"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="student">Student</option>
                    <option value="instructor">Instructor</option>
                  </select>
                </>
              )}

              <button className="button" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : formType === "login"
                    ? "Login"
                    : "Create account"}
              </button>
            </form>
          </section>
        )}

        {/* Instructor dashboard: create a course. */}
        {user && user.role === "instructor" && (
          <section className="card">
            <h2>Create a new course</h2>

            <form onSubmit={createCourse}>
              <label>Course title</label>
              <input
                className="input"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                required
              />

              <label>Description</label>
              <textarea
                className="input"
                rows="3"
                value={courseDescription}
                onChange={(e) => setCourseDescription(e.target.value)}
                required
              />

              <label>Category</label>
              <input
                className="input"
                value={courseCategory}
                onChange={(e) => setCourseCategory(e.target.value)}
              />

              <label>Price</label>
              <input
                className="input"
                type="number"
                min="0"
                value={coursePrice}
                onChange={(e) => setCoursePrice(e.target.value)}
              />

              <button className="button" disabled={loading}>
                Publish course
              </button>
            </form>
          </section>
        )}

        {/* Student dashboard: show enrolled courses. */}
        {user && user.role === "student" && (
          <section className="card">
            <h2>My learning</h2>

            {myCourses.length === 0 ? (
              <p className="muted">You have not enrolled in any courses yet.</p>
            ) : (
              myCourses.map((item) => (
                <p key={item._id}>
                  {item.course?.title} — {item.status}
                </p>
              ))
            )}
          </section>
        )}

        {/* Instructor and admin can see the enrolled students. */}
        {user && (user.role === "instructor" || user.role === "admin") && (
          <section className="card">
            <h2>Enrolled students</h2>

            {students.length === 0 ? (
              <p className="muted">No students have enrolled yet.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table width="100%" cellPadding="10">
                  <thead>
                    <tr>
                      <th align="left">Student</th>
                      <th align="left">Email</th>
                      <th align="left">Course</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((item) => (
                      <tr key={item._id}>
                        <td>{item.student?.name}</td>
                        <td>{item.student?.email}</td>
                        <td>{item.course?.title}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Admin dashboard: platform totals. */}
        {user && user.role === "admin" && adminStats && (
          <section className="card">
            <h2>Admin overview</h2>
            <p>Students: {adminStats.students}</p>
            <p>Instructors: {adminStats.instructors}</p>
            <p>Courses: {adminStats.courses}</p>
            <p>Enrollments: {adminStats.enrollments}</p>
          </section>
        )}

        {/* Course list is visible to everyone. */}
        <section>
          <h2>Available courses</h2>

          {courses.length === 0 && (
            <p className="muted">
              No courses yet. An instructor can publish the first course.
            </p>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: 16,
            }}
          >
            {courses.map((course) => (
              <article className="card" key={course._id}>
                <p style={{ color: "#4f46e5", fontWeight: "bold" }}>
                  {course.category}
                </p>
                <h3>{course.title}</h3>
                <p>{course.description}</p>
                <p className="muted">Instructor: {course.instructor?.name}</p>
                <h3>{course.price === 0 ? "Free" : "$" + course.price}</h3>

                {user && user.role === "student" && (
                  <button
                    className="button"
                    disabled={isEnrolled(course._id)}
                    onClick={() => enroll(course)}
                  >
                    {isEnrolled(course._id) ? "Already enrolled" : "Enroll now"}
                  </button>
                )}

                {!user && (
                  <p className="muted">Log in as a student to enroll.</p>
                )}
              </article>
            ))}
          </div>
        </section>

        <footer style={{ textAlign: "center", padding: 40 }} className="muted">
          CourseHub — Beginner learning project
        </footer>
      </div>
    </main>
  );
}
