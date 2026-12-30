"use client";
import { useState } from "react";
import { Field, RadioBoxes } from "@/components/account/parts";
export default function Page() {
  const [v, setV] = useState<"a" | "b" | null>("a");
  const [w, setW] = useState<"a" | "b" | null>(null);
  return (
    <main style={{ padding: 24 }} className="stack">
      <Field name="a" label="Default" value="Hello" onChange={() => {}} />
      <Field name="b" label="With helper" hint="Helper text here." optional value="" onChange={() => {}} />
      <Field name="c" label="Error" error="Something is wrong" value="x" onChange={() => {}} />
      <Field name="d" label="Success" success="Looks good" value="x" onChange={() => {}} />
      <div className="field"><label htmlFor="s">Select</label><select id="s"><option>One</option></select></div>
      <div className="field"><label htmlFor="t">Text area</label><textarea id="t" /></div>
      <label className="check"><input type="checkbox" /> Off</label>
      <label className="check"><input type="checkbox" defaultChecked /> On</label>
      <label className="switch"><input type="checkbox" role="switch" /> Switch off</label>
      <label className="switch"><input type="checkbox" role="switch" defaultChecked /> Switch on</label>
      <RadioBoxes name="r" label="Did this roll succeed?" hint="Pick one." value={v} onChange={setV} options={[{ value: "a", label: "This roll succeeded", help: "You clear 1 Willpower. The players keep the Focus, for now." }, { value: "b", label: "This roll failed", help: "Short." }]} />
      <RadioBoxes name="r2" label="Error group" value={w} onChange={setW} error="Say whether the roll succeeded or failed" options={[{ value: "a", label: "One" }, { value: "b", label: "Two" }]} />
    </main>
  );
}
