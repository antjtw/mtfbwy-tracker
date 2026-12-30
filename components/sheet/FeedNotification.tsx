import type { Part } from "@/lib/feedWords";

/** One notification: a picture, a title and a body. It never keeps time or moves; the feed does that, so a list can use it too. */
export function FeedNotification({ avatar, title, body, name }: { avatar: string | null; title: string; body: Part[]; /** For the letter shown when there is no picture */ name?: string }) {
  const letter = (name ?? title).trim().charAt(0).toUpperCase();
  return (
    <div className="feed-note">
      <span className="feed-avatar" aria-hidden="true">
        {avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={avatar} alt="" width={24} height={24} /> : <span>{letter}</span>}
      </span>
      <span className="feed-text">
        <span className="feed-title">{title}</span>
        {body.length ? (
          <span className="feed-body">
            {body.map((p, i) => (p.strong ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
          </span>
        ) : null}
      </span>
    </div>
  );
}
