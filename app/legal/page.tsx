import type { Metadata } from "next";
import { GAME_NAME, LONG_DISCLAIMER } from "@/lib/brand";

export const metadata: Metadata = { title: `Legal | ${GAME_NAME}` };

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function LegalPage() {
  return (
    <main id="main" className="legal">
      <h1>Legal</h1>
      <p>{LONG_DISCLAIMER}</p>

      <h2>Takedown and contact</h2>
      <p>
        If you hold rights in anything here and want it changed or removed, tell us and we will act promptly.
        {CONTACT ? (
          <>
            {" "}
            Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </>
        ) : null}
      </p>

      <h2>Your information</h2>
      <p>
        The tracker stores the names, Heroes and rolls you enter so your table can play together. It is not sold or
        shared for advertising. Ask us to delete a Hero or your details at any time.
      </p>
    </main>
  );
}
