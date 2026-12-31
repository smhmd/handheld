import { useState } from "react";

import { PadDrawing } from "../controller/PadDrawing.tsx";
import {
  type Connection,
  helpFor,
  type Kind,
  kindsFor,
  type Place,
  type Tip,
} from "../shared/environment.ts";

const KINDS: Record<Kind, string> = {
  xbox: "Xbox",
  playstation: "PlayStation",
  switch: "Switch",
  "8bitdo": "8BitDo",
  handheld: "Built into a handheld",
  other: "Another one",
};

const CONNECTIONS: Record<Connection, string> = { cable: "By cable", bluetooth: "By Bluetooth" };

interface HelpProps {
  place: Place;
  onClose: () => void;
}

/** It goes away by itself once a button arrives. */
export function Help({ place, onClose }: HelpProps) {
  const [kind, setKind] = useState<Kind>("xbox");
  const [connection, setConnection] = useState<Connection>("cable");
  const tips = helpFor(place, kind, connection);
  return (
    <section className="help">
      <div>
        <h1 className="title">
          {place.hasGamepads ? "Let's find out why" : `${place.name} has controllers turned off`}
        </h1>
        {place.hasGamepads && (
          <>
            <Choices
              legend="Which controller is it?"
              options={kindsFor(place).map((id) => [id, KINDS[id]] as const)}
              value={kind}
              onChange={setKind}
            />
            {kind !== "handheld" && (
              <Choices
                legend="How is it connected?"
                options={[
                  ["cable", CONNECTIONS.cable],
                  ["bluetooth", CONNECTIONS.bluetooth],
                ]}
                value={connection}
                onChange={setConnection}
              />
            )}
            <p className="listening">
              <PadDrawing family={null} pad={null} isWaiting className="w-24 flex-none" />
              Press a button after each change. This page goes on as soon as one gets through.
            </p>
            <button type="button" className="action" onClick={onClose}>
              Back
            </button>
          </>
        )}
      </div>
      <ol className="tips">
        {tips.map((tip) => (
          <TipItem key={`${kind} ${connection} ${tip.id}`} tip={tip} />
        ))}
      </ol>
    </section>
  );
}

interface ChoicesProps<T extends string> {
  legend: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}

function Choices<T extends string>({ legend, options, value, onChange }: ChoicesProps<T>) {
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      {options.map(([id, label]) => (
        <label key={id}>
          <input type="radio" name={legend} checked={id === value} onChange={() => onChange(id)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function TipItem({ tip }: { tip: Tip }) {
  const [isCopied, setIsCopied] = useState(false);
  const { title, text, steps, command, link } = tip;
  return (
    <li>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {steps && (
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {command && (
        <p className="command">
          <code>{command}</code>
          <button
            type="button"
            className="quiet"
            onClick={() =>
              void navigator.clipboard.writeText(command).then(() => setIsCopied(true))
            }
          >
            {isCopied ? "Copied" : "Copy"}
          </button>
        </p>
      )}
      {link && (
        <p>
          <a href={link.url} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        </p>
      )}
    </li>
  );
}
