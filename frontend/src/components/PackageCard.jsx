import { Link } from "react-router-dom";

function PackageCard({ packageData }) {

  if (!packageData) {
    return null;
  }

  const {
    id,
    name,
    destination,
    description,
    price,
    durationDays,
    availableSlots,
    imageUrl,
    status,
  } = packageData;


  return (
    <article className="package-card">

      {/* Image */}

      <div className="package-image">

        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name || "Travel package"}
          />
        ) : (
          <div className="package-image-placeholder">
            VoyageCraft
          </div>
        )}

        <div className="package-status">
          {status || "ACTIVE"}
        </div>

      </div>


      {/* Content */}

      <div className="package-content">

        <div className="package-location">
          {destination || "Destination"}
        </div>

        <h3>
          {name || "Travel Package"}
        </h3>

        <p className="package-description">
          {description ||
            "Discover an unforgettable travel experience with VoyageCraft."}
        </p>


        <div className="package-meta">

          <div>
            <span>
              DURATION
            </span>

            <strong>
              {durationDays || 0} Days
            </strong>
          </div>

          <div>
            <span>
              AVAILABLE
            </span>

            <strong>
              {availableSlots || 0} Slots
            </strong>
          </div>

        </div>


        <div className="package-footer">

          <div className="package-price">

            <span>
              FROM
            </span>

            <strong>
              ₹{Number(price || 0).toLocaleString("en-IN")}
            </strong>

          </div>


          <Link
            to={`/packages/${id}`}
            className="package-view-button"
          >
            View Details
            <span>↗</span>
          </Link>

        </div>

      </div>

    </article>
  );
}

export default PackageCard;