import Link from "next/link";

/**
 * Portrait, name, the build line and the link to edit. The portrait is a 64 px square; a Hero has no picture yet, so it shows
 * the first letter of the name until one is supplied.
 */
export function CharacterLockup({ name, build, editHref, levelUpHref, extra, portrait }: { name: string; build: React.ReactNode; editHref: string; levelUpHref: string; /** More links after Level up */ extra?: React.ReactNode; portrait?: string | null }) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <header className="cs-lockup">
      <div className="cs-portrait" aria-hidden="true">
        {portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portrait} alt="" width={64} height={64} />
        ) : (
          <span>{initial}</span>
        )}
      </div>
      <div className="cs-lockup-text">
        <h1 className="cs-lockup-name">{name}</h1>
        {build}
        <p className="cs-lockup-links">
          <Link className="cs-lockup-edit" href={editHref}>Edit this Hero</Link>
          <Link className="cs-lockup-edit" href={levelUpHref}>Level up</Link>
          {extra}
        </p>
      </div>
    </header>
  );
}
