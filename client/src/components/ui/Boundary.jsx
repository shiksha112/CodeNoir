import { Component } from "react";
export default class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section className="wrap py-16">
        <h1>500 · File interrupted</h1>
        <p>We lost the thread. Reopen this page to try again.</p>
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </section>
    ) : (
      this.props.children
    );
  }
}
