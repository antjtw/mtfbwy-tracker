const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

/** "Beta" tag and the feedback line, from the Figma Phase banner */
export function PhaseBanner() {
  return (
    <div className="phase-banner">
      <div className="phase-inner">
        <strong className="phase-tag">Beta</strong>
        <p>
          Help us improve MTFBWY,{" "}
          {CONTACT ? <a href={`mailto:${CONTACT}?subject=${encodeURIComponent("MTFBWY feedback")}`}>give your feedback by email</a> : "send us your feedback"}.
        </p>
      </div>
    </div>
  );
}
