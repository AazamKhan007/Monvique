import { useState } from "react";
import { toAssetUrl } from "../lib/api";

// Display an intentional placeholder when an image is missing or cannot load.
export default function ProductImage({ image, title, variant = "card" }) {
  const [failedSource, setFailedSource] = useState(null);
  const source = image ? toAssetUrl(image) : "";
  const showPlaceholder = !source || failedSource === source;

  if (showPlaceholder) {
    return (
      <div className={`product-image-placeholder product-image-placeholder--${variant}`} role="img" aria-label={`Image unavailable for ${title}`}>
        <svg viewBox="0 0 48 48" aria-hidden="true" fill="none">
          <path d="M12 15h24l2 25H10l2-25Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 18v-5a6 6 0 0 1 12 0v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span>Image coming soon</span>
      </div>
    );
  }

  const className = variant === "detail" ? "detail-image" : "product-image";
  return <img src={source} alt={title} loading="lazy" className={className} onError={() => setFailedSource(source)} />;
}
