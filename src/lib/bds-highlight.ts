/**
 * BDFD (BDScript) sozdizimi vurgulama.
 *
 * Tema renkleri BDFD'nin editor temasindan alinmistir:
 * - duz metin: #9AE569
 * - genel fonksiyonlar ($func): #73FBFF
 * - kontrol akisi ($if/$else/$try ...): #A37FFC
 * - $nomention: #FF77F9
 * - parantezler [ ]: #FF4C4C (kalin)
 * - arguman ayraci ; (parantez icinde): #FF484A (kalin)
 */

export type BdsTokenKind =
  | "text"
  | "function"
  | "control"
  | "nomention"
  | "bracket"
  | "semicolon";

export interface BdsToken {
  text: string;
  kind: BdsTokenKind;
}

export const BDS_COLORS: Record<BdsTokenKind, string> = {
  text: "#9AE569",
  function: "#73FBFF",
  control: "#A37FFC",
  nomention: "#FF77F9",
  bracket: "#FF4C4C",
  semicolon: "#FF484A",
};

const CONTROL_FUNCTIONS = new Set([
  "catch",
  "else",
  "elseif",
  "endif",
  "endtry",
  "error",
  "if",
  "try",
]);

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch);
}

function isIdentChar(ch: string): boolean {
  return /[A-Za-z0-9_]/.test(ch);
}

export function tokenizeBds(code: string): BdsToken[] {
  const tokens: BdsToken[] = [];
  let depth = 0;
  let i = 0;

  let textBuf = "";
  const flushText = () => {
    if (textBuf) {
      tokens.push({ text: textBuf, kind: "text" });
      textBuf = "";
    }
  };
  const push = (text: string, kind: BdsTokenKind) => {
    flushText();
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind) last.text += text;
    else tokens.push({ text, kind });
  };

  while (i < code.length) {
    const ch = code[i];

    // Kaçış: \[ \] \; \$ gibi kaçışlar düz metin olarak kalır.
    if (ch === "\\" && i + 1 < code.length) {
      textBuf += code.slice(i, i + 2);
      i += 2;
      continue;
    }

    if (ch === "$" && i + 1 < code.length && isIdentStart(code[i + 1])) {
      let j = i + 1;
      while (j < code.length && isIdentChar(code[j])) j++;
      const raw = code.slice(i, j);
      const name = raw.slice(1).toLowerCase();
      const kind: BdsTokenKind =
        name === "nomention"
          ? "nomention"
          : CONTROL_FUNCTIONS.has(name)
            ? "control"
            : "function";
      push(raw, kind);
      i = j;
      continue;
    }

    if (ch === "[") {
      depth++;
      push(ch, "bracket");
      i++;
      continue;
    }
    if (ch === "]") {
      if (depth > 0) depth--;
      push(ch, "bracket");
      i++;
      continue;
    }
    if (ch === ";" && depth > 0) {
      push(ch, "semicolon");
      i++;
      continue;
    }

    textBuf += ch;
    i++;
  }
  flushText();
  return tokens;
}
