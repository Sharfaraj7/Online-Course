import "./globals.css";

export const metadata = {
  title: "CourseHub",
  description: "Course enrollment platform"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
