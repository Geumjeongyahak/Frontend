import React from "react";
import icons from "./icons.json";
import katex from "katex";
export function Icon({ name }: { name: keyof typeof icons | string }) {
  return (
    <svg
      className="symbol"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icons[name as keyof typeof icons] || "" }}
    />
  );
}
export function Formula({ tex, block = true }: { tex: string; block?: boolean }) {
  return (
    <span
      className={block ? "v1-formula-line" : "v1-formula-inline"}
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(tex, {
          displayMode: block,
          throwOnError: false,
          trust: false,
        }),
      }}
    />
  );
}
export function Badge({ state, label }: { state: string; label: string }) {
  return <span className={"badge " + state}>{label}</span>;
}
export function Back({ onClick }: { onClick: () => void }) {
  return (
    <button className="v1-back" onClick={onClick}>
      <Icon name="left" />
      뒤로
    </button>
  );
}
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="v1-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
