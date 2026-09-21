import { Link } from "react-router-dom";

function Home() {
  return (
    <div className="home-page">

      {/* ================= HERO ================= */}

      <section className="hero-section">

        <div className="hero-image">
          <img
            src="https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=2200&q=90"
            alt="Beautiful travel destination"
          />
        </div>

        <div className="hero-overlay"></div>

        <div className="container hero-container">

          <div className="hero-content">

            <div className="hero-eyebrow">
              <span></span>
              EXPLORE · DISCOVER · EXPERIENCE
            </div>

            <h1>
              Your journey
              <br />
              <i>starts here.</i>
            </h1>

            <p>
              Discover remarkable places, explore curated travel
              experiences, and turn your next trip into a story
              worth remembering.
            </p>

            <div className="hero-buttons">

              <Link
                to="/packages"
                className="hero-main-btn"
              >
                Explore Packages
                <span>↗</span>
              </Link>

              <a
                href="#experience"
                className="hero-scroll-btn"
              >
                Discover more
                <span>↓</span>
              </a>

            </div>

          </div>


          {/* Floating journey card */}

          <div className="journey-glass-card">

            <div className="journey-card-header">
              <span>YOUR NEXT JOURNEY</span>
              <div className="journey-live">
                <span></span>
                READY
              </div>
            </div>

            <div className="journey-route">

              <div className="route-location">
                <small>FROM</small>
                <strong>Anywhere</strong>
              </div>

              <div className="route-middle">
                <div className="route-line"></div>
                <span>✈</span>
              </div>

              <div className="route-location">
                <small>TO</small>
                <strong>Somewhere beautiful</strong>
              </div>

            </div>

            <div className="journey-card-footer">
              <span>PLAN</span>
              <span>EXPLORE</span>
              <span>BOOK</span>
              <span>BELONG</span>
            </div>

          </div>

        </div>


        <div className="hero-bottom">

          <div className="hero-scroll-indicator">
            <span>SCROLL TO EXPLORE</span>
            <div></div>
          </div>

          <div className="hero-location">
            VOYAGECRAFT · TRAVEL DIFFERENTLY
          </div>

        </div>

      </section>


      {/* ================= INTRO ================= */}

      <section
        className="intro-section section"
        id="experience"
      >

        <div className="container">

          <div className="intro-grid">

            <div>

              <div className="section-label">
                THE VOYAGECRAFT EXPERIENCE
              </div>

              <h2 className="large-heading">
                Travel planning,
                <br />
                <span>reimagined.</span>
              </h2>

            </div>

            <div className="intro-description">

              <p>
                VoyageCraft brings travel discovery and reservation
                management together in one connected experience.
              </p>

              <p>
                From discovering a destination to managing your
                reservation, every step is designed around the traveler.
              </p>

              <Link
                to="/packages"
                className="underlined-link"
              >
                Explore our packages
                <span>↗</span>
              </Link>

            </div>

          </div>

        </div>

      </section>


      {/* ================= IMAGE EXPERIENCE ================= */}

      <section className="experience-section">

        <div className="experience-image">

          <img
            src="https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=2000&q=90"
            alt="Mountain travel landscape"
          />

        </div>

        <div className="experience-overlay"></div>

        <div className="container experience-container">

          <div className="experience-content">

            <div className="section-label light-label">
              ONE CONNECTED JOURNEY
            </div>

            <h2>
              From the first
              <br />
              <i>idea</i> to the
              <br />
              final booking.
            </h2>

            <p>
              Discover packages, explore destinations and manage
              your reservations through a simple and connected
              travel experience.
            </p>

            <Link
              to="/packages"
              className="experience-link"
            >
              Start exploring
              <span>↗</span>
            </Link>

          </div>

        </div>

      </section>


      {/* ================= HOW IT WORKS ================= */}

      <section className="workflow-section section">

        <div className="container">

          <div className="workflow-heading">

            <div>

              <div className="section-label">
                HOW IT WORKS
              </div>

              <h2 className="large-heading">
                Your journey,
                <br />
                <span>beautifully connected.</span>
              </h2>

            </div>

            <p>
              A simple travel workflow designed to take you from
              discovery to reservation without unnecessary friction.
            </p>

          </div>


          <div className="workflow-grid">

            <div className="workflow-item">

              <div className="workflow-number">
                01
              </div>

              <div className="workflow-icon">
                ◌
              </div>

              <h3>Discover</h3>

              <p>
                Explore travel packages and discover destinations
                for your next adventure.
              </p>

            </div>


            <div className="workflow-arrow">
              →
            </div>


            <div className="workflow-item">

              <div className="workflow-number">
                02
              </div>

              <div className="workflow-icon">
                ◇
              </div>

              <h3>Explore</h3>

              <p>
                View package details, pricing, duration and
                availability before choosing.
              </p>

            </div>


            <div className="workflow-arrow">
              →
            </div>


            <div className="workflow-item">

              <div className="workflow-number">
                03
              </div>

              <div className="workflow-icon">
                +
              </div>

              <h3>Book</h3>

              <p>
                Create your reservation through a secure,
                connected booking workflow.
              </p>

            </div>


            <div className="workflow-arrow">
              →
            </div>


            <div className="workflow-item">

              <div className="workflow-number">
                04
              </div>

              <div className="workflow-icon">
                ✓
              </div>

              <h3>Belong</h3>

              <p>
                Keep your reservations together and manage
                your journey from one place.
              </p>

            </div>

          </div>

        </div>

      </section>


      {/* ================= DESTINATIONS ================= */}

      <section className="destinations-section section">

        <div className="container">

          <div className="destinations-heading">

            <div>

              <div className="section-label">
                THE WORLD AWAITS
              </div>

              <h2 className="large-heading">
                Somewhere
                <br />
                <span>worth going.</span>
              </h2>

            </div>

            <p>
              Your next story could begin anywhere.
              Start exploring and find the journey that feels
              right for you.
            </p>

          </div>


          <div className="destination-layout">

            <div className="destination-main">

              <img
                src="https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=1500&q=90"
                alt="Tropical destination"
              />

              <div className="destination-content">

                <span>01 / ESCAPE</span>

                <h3>
                  Into the
                  <br />
                  unknown.
                </h3>

                <div className="destination-arrow">
                  ↗
                </div>

              </div>

            </div>


            <div className="destination-side">

              <div className="destination-small">

                <img
                  src="https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=1000&q=90"
                  alt="Island destination"
                />

                <div className="destination-content">

                  <span>02 / DISCOVER</span>

                  <h3>
                    Find your
                    <br />
                    horizon.
                  </h3>

                </div>

              </div>


              <div className="destination-quote">

                <div className="quote-symbol">
                  “
                </div>

                <p>
                  The world is full of places
                  waiting to become memories.
                </p>

                <div className="quote-line"></div>

                <span>
                  VOYAGECRAFT
                </span>

              </div>

            </div>

          </div>

        </div>

      </section>


      {/* ================= FINAL CTA ================= */}

      <section className="final-cta">

        <img
          src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=2200&q=90"
          alt="Scenic travel landscape"
        />

        <div className="final-cta-overlay"></div>

        <div className="final-cta-content">

          <div className="section-label light-label">
            YOUR NEXT CHAPTER
          </div>

          <h2>
            Where will
            <br />
            you go next?
          </h2>

          <p>
            Your journey is waiting.
          </p>

          <Link
            to="/packages"
            className="final-cta-button"
          >
            Explore VoyageCraft
            <span>↗</span>
          </Link>

        </div>

      </section>

    </div>
  );
}

export default Home;