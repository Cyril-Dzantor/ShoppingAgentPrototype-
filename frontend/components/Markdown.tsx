// Minimal, safe-ish markdown renderer for the buying verdict.
// Supports: headings, bold, italic, inline code, lists, links, blockquotes, hr, tables.
// No raw HTML. Used only for assistant content from our own backend.

import type { ReactNode } from "react";

interface MarkdownProps {
  text: string;
}

export default function Markdown({ text }: MarkdownProps) {
  const blocks = parseBlocks(text);
  return (
    <div className="verdict">
      {blocks.map((block, i) => renderBlock(block, i))}
    </div>
  );
}

type Block =
  | { type: "heading"; level: number; content: string }
  | { type: "paragraph"; content: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "blockquote"; content: string }
  | { type: "hr" }
  | { type: "table"; header: string[]; rows: string[][] };

function parseBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // Skip blank
    if (line.trim() === "") {
      i++;
      continue;
    }
    // Heading
    const hMatch = /^(#{1,4})\s+(.*)$/.exec(line);
    if (hMatch) {
      blocks.push({ type: "heading", level: hMatch[1].length, content: hMatch[2] });
      i++;
      continue;
    }
    // HR
    if (/^(---|\*\*\*|___)\s*$/.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }
    // Blockquote
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", content: quoteLines.join(" ") });
      continue;
    }
    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }
    // Table (looks like: | a | b |  followed by |---|---|)
    if (line.startsWith("|") && i + 1 < lines.length && /^\|[\s:|-]+\|/.test(lines[i + 1])) {
      const header = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", header, rows });
      continue;
    }
    // Paragraph: gather until blank line or block starter
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^[-*]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^(---|\*\*\*|___)\s*$/.test(lines[i]) &&
      !lines[i].startsWith("|")
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: "paragraph", content: paraLines.join(" ") });
  }
  return blocks;
}

function splitTableRow(line: string): string[] {
  return line
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
}

function renderBlock(block: Block, key: number): ReactNode {
  switch (block.type) {
    case "heading": {
      const Tag = (`h${Math.min(block.level, 4)}` as unknown) as keyof JSX.IntrinsicElements;
      return <Tag key={key}>{renderInline(block.content)}</Tag>;
    }
    case "paragraph":
      return <p key={key}>{renderInline(block.content)}</p>;
    case "ul":
      return (
        <ul key={key}>
          {block.items.map((it, i) => <li key={i}>{renderInline(it)}</li>)}
        </ul>
      );
    case "ol":
      return (
        <ol key={key}>
          {block.items.map((it, i) => <li key={i}>{renderInline(it)}</li>)}
        </ol>
      );
    case "blockquote":
      return <blockquote key={key}>{renderInline(block.content)}</blockquote>;
    case "hr":
      return <hr key={key} />;
    case "table":
      return (
        <table key={key}>
          <thead>
            <tr>
              {block.header.map((h, i) => <th key={i}>{renderInline(h)}</th>)}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => <td key={ci}>{renderInline(cell)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}

// Inline parser: handles **bold**, *italic*, `code`, [text](url)
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let remaining = text;
  let key = 0;
  while (remaining.length > 0) {
    // bold
    const bold = /\*\*(.+?)\*\*/.exec(remaining);
    const italic = /(?<!\*)\*([^*]+)\*(?!\*)/.exec(remaining);
    const code = /`([^`]+)`/.exec(remaining);
    const link = /\[([^\]]+)\]\(([^)]+)\)/.exec(remaining);

    const matches = [
      { kind: "bold" as const, m: bold },
      { kind: "italic" as const, m: italic },
      { kind: "code" as const, m: code },
      { kind: "link" as const, m: link },
    ].filter((x) => x.m);

    if (matches.length === 0) {
      nodes.push(remaining);
      break;
    }
    // Pick the earliest match
    matches.sort((a, b) => (a.m!.index ?? 0) - (b.m!.index ?? 0));
    const next = matches[0];
    const idx = next.m!.index ?? 0;
    if (idx > 0) nodes.push(remaining.slice(0, idx));
    if (next.kind === "bold") {
      nodes.push(<strong key={key++}>{next.m![1]}</strong>);
    } else if (next.kind === "italic") {
      nodes.push(<em key={key++}>{next.m![1]}</em>);
    } else if (next.kind === "code") {
      nodes.push(<code key={key++}>{next.m![1]}</code>);
    } else if (next.kind === "link") {
      const url = next.m![2];
      const isExternal = /^https?:\/\//.test(url);
      nodes.push(
        <a
          key={key++}
          href={url}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
        >
          {next.m![1]}
        </a>,
      );
    }
    remaining = remaining.slice(idx + next.m![0].length);
  }
  return nodes;
}
