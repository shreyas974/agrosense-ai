import './style.css';
export const metadata = {
  title: 'Kanmani (ಕಣ್ಮಣಿ) · AgroSense Autonomous Robotics Command Center',
  description:
    'Autonomous agricultural rover simulation with Gazebo live telemetry, Classical CNN vs. 4-qubit PennyLane VQC plant disease detection, and bilingual Kannada/English voice control.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
