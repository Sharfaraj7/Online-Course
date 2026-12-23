# Create an admin account

For this beginner project, register a user normally as Student or Instructor.
Open MongoDB Compass, connect to your database (`coursehub`), open the `users` collection, find your user, and change:

`role: "student"`

to:

`role: "admin"`

This is a manual learning/demo method. Do not expose admin role selection on public registration.
