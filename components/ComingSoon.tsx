import { PageHeading } from "@/components/PageHeading";

export function ComingSoon({ title, lede }: { title: string; lede: string }) {
  return (
    <main>
      <div className="col">
        <PageHeading title={title}>
          <p className="lede">{lede}</p>
        </PageHeading>
      </div>
    </main>
  );
}
