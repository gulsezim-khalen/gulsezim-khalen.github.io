import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="nf">
      <div className="nf-num">4<span>0</span>4</div>
      <h1>This page took a <em>gap year</em></h1>
      <p className="muted">The link may be old, or the page was moved. Everything else is right where you left it.</p>
      <Link to="/" className="btn fill">Back to home</Link>
    </div>
  );
}
