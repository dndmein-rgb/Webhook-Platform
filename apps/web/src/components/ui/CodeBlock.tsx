import { useMemo, useState, type ReactNode } from "react";

export type CodeLanguage = "python" | "typescript" | "bash" | "json" | "text";

export interface CodeBlockProps {
  code: string;
  language: CodeLanguage;
  filename?: string;
  /** Max height of the scrolling body, in Tailwind classes. */
  maxHeightClass?: string;
}

type TokenKind = "comment" | "string" | "number" | "keyword" | "fn" | "ident" | "text";

interface Token {
  kind: TokenKind;
  value: string;
}

const KEYWORDS: Record<CodeLanguage, ReadonlySet<string>> = {
  python: new Set([
    "import",
    "from",
    "as",
    "def",
    "return",
    "if",
    "elif",
    "else",
    "for",
    "while",
    "in",
    "try",
    "except",
    "finally",
    "raise",
    "with",
    "class",
    "lambda",
    "not",
    "and",
    "or",
    "is",
    "None",
    "True",
    "False",
    "pass",
    "break",
    "continue",
    "yield",
    "async",
    "await",
  ]),
  typescript: new Set([
    "import",
    "from",
    "export",
    "default",
    "const",
    "let",
    "var",
    "function",
    "return",
    "if",
    "else",
    "for",
    "while",
    "try",
    "catch",
    "finally",
    "throw",
    "new",
    "async",
    "await",
    "class",
    "extends",
    "interface",
    "type",
    "typeof",
    "true",
    "false",
    "null",
    "undefined",
    "of",
    "in",
  ]),
  bash: new Set(["export", "if", "then", "else", "fi", "for", "do", "done", "echo", "curl"]),
  json: new Set(["true", "false", "null"]),
  text: new Set(),
};

const CLASS: Record<TokenKind, string> = {
  comment: "italic text-muted",
  string: "text-emerald-300",
  number: "text-amber-300",
  keyword: "text-violet-300",
  fn: "text-sky-300",
  ident: "text-fg-secondary",
  text: "text-fg-secondary",
};

function commentPattern(language: CodeLanguage): string {
  return language === "python" || language === "bash" ? "#[^\\n]*" : "\\/\\/[^\\n]*";
}

function buildRegex(language: CodeLanguage): RegExp {
  const source = [
    `(${commentPattern(language)})`,
    `("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)`,
    `(\\b\\d[\\d_.]*\\b)`,
    `(\\b[A-Za-z_$][\\w$]*\\b)`,
  ].join("|");
  return new RegExp(source, "g");
}

/** Tokenizes one line. Lines are processed independently, which keeps the regex simple. */
function tokenizeLine(line: string, language: CodeLanguage): Token[] {
  if (language === "text") return [{ kind: "text", value: line }];

  const keywords = KEYWORDS[language];
  const re = buildRegex(language);
  const tokens: Token[] = [];
  let cursor = 0;

  for (const match of line.matchAll(re)) {
    const start = match.index;
    if (start > cursor) tokens.push({ kind: "text", value: line.slice(cursor, start) });

    const [full, comment, str, num, ident] = match;
    const end = start + full.length;

    if (comment !== undefined) {
      tokens.push({ kind: "comment", value: full });
    } else if (str !== undefined) {
      tokens.push({ kind: "string", value: full });
    } else if (num !== undefined) {
      tokens.push({ kind: "number", value: full });
    } else if (ident !== undefined) {
      if (keywords.has(ident)) {
        tokens.push({ kind: "keyword", value: full });
      } else if (line[end] === "(") {
        tokens.push({ kind: "fn", value: full });
      } else {
        tokens.push({ kind: "ident", value: full });
      }
    }
    cursor = end;
  }

  if (cursor < line.length) tokens.push({ kind: "text", value: line.slice(cursor) });
  return tokens;
}

function renderLine(line: string, language: CodeLanguage): ReactNode[] {
  return tokenizeLine(line, language).map((t, i) => (
    <span key={i} className={CLASS[t.kind]}>
      {t.value}
    </span>
  ));
}

function LanguagePill({ language }: { language: CodeLanguage }) {
  return (
    <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted ring-1 ring-inset ring-white/10">
      {language === "typescript" ? "ts" : language}
    </span>
  );
}

export function CodeBlock({
  code,
  language,
  filename,
  maxHeightClass = "max-h-[28rem]",
}: CodeBlockProps) {
  const [copied, setCopied] = useState<boolean>(false);

  const lines = useMemo<string[]>(() => code.replace(/\n$/, "").split("\n"), [code]);
  const gutterWidth = String(lines.length).length;

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => {
      setCopied(false);
    }, 1600);
  };

  return (
    <div className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0a0d16] shadow-[0_20px_60px_-25px_rgb(0_0_0/0.8)]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-warn/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-ok/70" />
          </div>
          {filename ? (
            <span className="mono truncate text-xs text-fg-secondary">{filename}</span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <LanguagePill language={language} />
          <button
            type="button"
            onClick={() => {
              void copy();
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              copied
                ? "bg-ok/15 text-ok"
                : "bg-white/5 text-fg-secondary hover:bg-white/10 hover:text-fg"
            }`}
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>
      </div>

      <div className={`overflow-auto ${maxHeightClass}`}>
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="group/line hover:bg-white/[0.03]">
                <td
                  aria-hidden
                  className="select-none pl-4 pr-4 text-right align-top font-mono text-[12px] leading-6 text-faint"
                  style={{ minWidth: `${String(gutterWidth + 2)}ch` }}
                >
                  {idx + 1}
                </td>
                <td className="w-full pr-6 align-top">
                  <pre className="mono m-0 whitespace-pre text-[12.5px] leading-6">
                    {line.length === 0 ? " " : renderLine(line, language)}
                  </pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
