import { useParams } from 'react-router-dom';

export default function ViewerPage() {
  const { sessionId } = useParams();

  return (
    <section className="panel">
      <h2>Viewer Page (Stub)</h2>
      <p className="muted">Session: {sessionId}</p>
      <p className="muted">Real-time socket rendering will be implemented in PR2.</p>
    </section>
  );
}
