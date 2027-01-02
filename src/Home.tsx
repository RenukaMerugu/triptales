import { Link } from 'react-router-dom'
import { useAuth } from './AuthContext'

export default function Home() {
  const { session } = useAuth()
  return (
    <>
  <header className="site-header">
    <nav className="nav wrap" aria-label="Main navigation">
      <a className="logo" href="#top" aria-label="TripTales home"><span className="logo-mark" aria-hidden="true">t</span> TripTales<span style={{ color: "#c9784c" }}>.</span></a>
      <div className="nav-links">
        <a href="#features">The experience</a>
        <a href="#story">Your story</a>
        <a href="#about">About</a>
      </div>
      <div className="nav-actions">
        <Link className="nav-sign-in" to="/explore">Explore</Link>
        {!session && <Link className="nav-sign-in" to="/login">Sign in</Link>}
        <Link className="button nav-cta" to={session ? '/dashboard' : '/register'}>{session ? 'Dashboard' : 'Get started'} <span aria-hidden="true">↗</span></Link>
      </div>
    </nav>
  </header>

  <main id="top">
    <section className="hero wrap" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">A home for your adventures</p>
        <h1 className="serif" id="hero-title">Every journey<br />has a <em>story.</em></h1>
        <p className="hero-description">The places you go. The moments you collect. The stories you'll want to remember forever. Keep them all together, beautifully.</p>
        <div className="hero-actions">
          <a className="button" href="#story">Discover your story <span aria-hidden="true">↗</span></a>
          <a className="text-link" href="#features">See how it works <span aria-hidden="true">↓</span></a>
        </div>
        <div className="hero-note">
          <svg width="17" height="19" viewBox="0 0 17 19" fill="none" aria-hidden="true"><path d="M8.5 1.5 15 4v4.7c0 4.1-2.7 6.9-6.5 8.8C4.7 15.6 2 12.8 2 8.7V4l6.5-2.5Z" stroke="currentColor" strokeWidth="1.3"/><path d="m5.8 9 1.8 1.8 3.7-3.7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
          A little space for memories, made with privacy in mind
        </div>
      </div>
      <div className="hero-visual">
        <img className="hero-image" src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&amp;fit=crop&amp;w=1100&amp;q=85" alt="A peaceful mountain lake surrounded by trees" />
        <span className="vertical-note" aria-hidden="true">Collect moments, not things</span>
        <div className="photo-label">
          <span className="pin" aria-hidden="true">✳</span>
          <div><strong>Somewhere wonderful</strong><small>Memories worth keeping</small></div>
        </div>
      </div>
    </section>

    <div className="intro-strip" aria-label="TripTales values">
      <div className="strip-content wrap">
        <p>For the places you've been.</p><span aria-hidden="true">✳</span>
        <p>For the moments you loved.</p><span aria-hidden="true">✳</span>
        <p>For the stories still to come.</p>
      </div>
    </div>

    <section className="section wrap" id="features" aria-labelledby="features-title">
      <div className="section-heading">
        <p className="eyebrow">The little things, all in one place</p>
        <h2 className="serif" id="features-title">A more meaningful way<br />to <em>remember.</em></h2>
        <p>More than a photo album, TripTales is imagined as a place for everything that makes a journey yours.</p>
      </div>
      <div className="features">
        <article className="feature">
          <div className="feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M8 5V3m8 2V3M3 9h18m-14 4h3m-3 3h7"/></svg></div>
          <h3>Your travel journal</h3>
          <p>Give every adventure a home, from the first day to the journey back.</p>
        </article>
        <article className="feature">
          <div className="feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 3-4 5 6"/></svg></div>
          <h3>Memories that last</h3>
          <p>Bring your favorite photographs, captions, and little moments together.</p>
        </article>
        <article className="feature">
          <div className="feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/><circle cx="12" cy="11" r="1"/></svg></div>
          <h3>Places on a map</h3>
          <p>Remember the places you've wandered, and see your adventures unfold.</p>
        </article>
        <article className="feature">
          <div className="feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-4.1-7-10V5l7-2 7 2v6c0 5.9-7 10-7 10Z"/><rect x="9" y="10" width="6" height="5" rx="1"/><path d="M10 10V8.7a2 2 0 0 1 4 0V10"/></svg></div>
          <h3>Yours to share</h3>
          <p>Keep your stories private, or share a journey with the people you love.</p>
        </article>
      </div>
      <p className="features-note">A glimpse of the experience we're creating.</p>
    </section>

    <section className="section story-section" id="story" aria-labelledby="story-title">
      <div className="story-grid wrap">
        <div className="story-visual">
          <img className="story-image" src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&amp;fit=crop&amp;w=900&amp;q=85" alt="A winding road through a mountain landscape" loading="lazy" />
          <div className="story-card">
            <img src="https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&amp;fit=crop&amp;w=450&amp;q=80" alt="Sunrise over a misty landscape" loading="lazy" />
            <p>A morning to remember.</p>
            <small>A little moment from the road</small>
          </div>
        </div>
        <div className="story-copy">
          <p className="eyebrow">Made for your kind of adventure</p>
          <h2 className="serif" id="story-title">The best souvenirs are <em>the stories.</em></h2>
          <p>That sunrise you woke up early for. The meal you still talk about. A road you didn't plan to take. Some things deserve more than a place in your camera roll.</p>
          <p>Imagine a journal that brings your photos, places, and memories together, day by day. A story you can revisit whenever you like.</p>
          <ul className="story-list">
            <li>Collect your favorite moments in one place</li>
            <li>Follow your journey, day by day</li>
            <li>Share only the stories you choose</li>
          </ul>
          <a className="text-link" href="#about">The idea behind TripTales <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>

    <section className="closing" id="about" aria-labelledby="closing-title">
      <p className="eyebrow">Your next chapter awaits</p>
      <h2 className="serif" id="closing-title">Go places. Make memories.<br /><em>Keep them close.</em></h2>
      <p>TripTales is being created for the journeys worth remembering.<br />Here's to every story still waiting to be told.</p>
      <a className="button" href="#top">Back to the beginning <span aria-hidden="true">↑</span></a>
    </section>
  </main>

  <footer className="footer">
    <div className="footer-inner wrap">
      <a className="logo" href="#top"><span className="logo-mark" aria-hidden="true">t</span> TripTales<span style={{ color: "#c9784c" }}>.</span></a>
      <p>Made for the moments that stay with you.</p>
      <div className="footer-credit">
        <span>Site by Renuka</span>
        <a href="https://www.linkedin.com/in/renuka-merugu" target="_blank" rel="noopener noreferrer" aria-label="Renuka's LinkedIn profile (opens in a new tab)">
          <svg className="footer-social-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect width="24" height="24" rx="5" fill="#0a66c2"/><path fill="#fff" d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45z"/></svg>
          LinkedIn
        </a>
      </div>
      <a href="#top">Back to top ↑</a>
    </div>
  </footer>
    </>
  )
}
