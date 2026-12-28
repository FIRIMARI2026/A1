import { all, create, type MathJsInstance } from "mathjs";

// High-precision deterministic math engine (64-digit BigNumber, avoids 0.1 + 0.2 = 0.30000000000000004)
const math: MathJsInstance = create(all, {
  number: "BigNumber",
  precision: 64,
});

// Block unsafe or unbounded meta-functions
const BLOCKED_FN_NAMES = [
  "import",
  "createUnit",
  "evaluate",
  "parse",
  "simplify",
  "compile",
  "help",
  "range",
  "ones",
  "zeros",
  "identity",
];
for (const name of BLOCKED_FN_NAMES) {
  try {
    math.import(
      {
        [name]: () => {
          throw new Error(`Function "${name}" is disabled for safety.`);
        },
      },
      { override: true }
    );
  } catch {
    // ignore if symbol does not exist in this mathjs version
  }
}

export interface MathEvalResult {
  ok: boolean;
  expression: string;
  result?: string;
  error?: string;
}

function normalizeMathExpression(raw: string): string {
  let s = String(raw || "").trim();
  // Strip wrapping $ or $$ or backticks
  s = s.replace(/^\$\$?|\$\$?$/g, "").replace(/^`|`$/g, "").trim();
  // Convert spaces inside large numbers like "1 000 000" -> "1000000"
  s = s.replace(/(\d)\s+(?=\d{3}(?:\D|$))/g, "$1");
  // Normalize Unicode math symbols
  s = s
    .replace(/[×·⋅]/g, "*")
    .replace(/[÷∶]/g, "/")
    .replace(/[−–—]/g, "-")
    .replace(/π/g, "pi")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√\s*(\d+(?:\.\d+)?)/g, "sqrt($1)")
    .replace(/\bln\s*\(/gi, "log(")
    .replace(/\btg\s*\(/gi, "tan(")
    .replace(/\bctg\s*\(/gi, "cot(");

  // Handle "15% of 480000" / "15% от 480000" / "480000 ning 15% i" BEFORE standalone %
  s = s
    .replace(
      /(\d+(?:\.\d+)?)\s*(?:%|foiz|percent)?\s*(?:of|от)\s*(\d+(?:\.\d+)?)/gi,
      "(($1)/100)*($2)"
    )
    .replace(
      /(\d+(?:\.\d+)?)\s*ning\s*(\d+(?:\.\d+)?)\s*(?:%|foiz(?:i)?)(?:\s*i)?/gi,
      "($1)*(($2)/100)"
    );

  // Convert standalone postfix percentages like "15%", "15% * 200", "200 + 15%"
  // while leaving binary modulo like "17 % 5" untouched.
  s = s.replace(/(\d+(?:\.\d+)?)\s*%(?!\s*[\d(a-zA-Z])/g, "($1/100)");

  return s.trim();
}

function hasUnsafeExponent(expr: string): boolean {
  // Reject huge chained powers like 9^9^9 or exponents > 2000
  if (/\^[^()]*\^/.test(expr)) return true;
  const powMatches = expr.matchAll(/\^\s*\(?([0-9]+(?:\.[0-9]+)?)\)?/g);
  for (const m of powMatches) {
    if (Number(m[1]) > 2000) return true;
  }
  const factMatches = expr.matchAll(/([0-9]+)\s*!/g);
  for (const m of factMatches) {
    if (Number(m[1]) > 170) return true;
  }
  return false;
}

function formatExactResult(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return String(value);
  if (value === null || value === undefined) return "";
  try {
    const maybeBN = value as { isBigNumber?: boolean; isInteger?: () => boolean };
    const isExactInt = Boolean(maybeBN?.isBigNumber && maybeBN.isInteger?.());
    const formatted = math.format(value as never, {
      notation: "auto",
      lowerExp: -12,
      upperExp: isExactInt ? 64 : 40,
      precision: isExactInt ? 64 : 40,
    });
    // Strip quotes from formatted strings and unnecessary trailing decimal zeros
    const clean = formatted.replace(/^"|"$/g, "");
    if (/^-?\d+\.\d+$/.test(clean)) {
      return clean.replace(/\.?0+$/, "");
    }
    return clean;
  } catch {
    return String(value);
  }
}

export function evaluateMathExpression(rawExpr: string): MathEvalResult {
  const original = String(rawExpr || "").trim();
  if (!original || original.length > 220) {
    return {
      ok: false,
      expression: original.slice(0, 220),
      error: "Ifoda bo'sh yoki juda uzun (maks 220 belgi).",
    };
  }

  const expr = normalizeMathExpression(original);
  if (!expr) {
    return { ok: false, expression: original, error: "Ifoda bo'sh." };
  }
  if (hasUnsafeExponent(expr)) {
    return {
      ok: false,
      expression: original,
      error: "Daraja yoki faktorial qiymati juda katta.",
    };
  }

  try {
    // Support symbolic derivative syntax: derivative(x^3 + 2x, x)
    const derivMatch = expr.match(/^derivative\s*\(\s*([^,]+),\s*([a-zA-Z])\s*\)$/i);
    if (derivMatch) {
      const derived = math.derivative(derivMatch[1].trim(), derivMatch[2].trim());
      return { ok: true, expression: original, result: derived.toString() };
    }

    // Disallow assignments or multi-statement semicolons
    if (/[;=]/.test(expr)) {
      return {
        ok: false,
        expression: original,
        error: "Faqat bitta matematik ifoda kiriting (= yoki ; ishlatmang).",
      };
    }

    const rawResult = math.evaluate(expr);
    if (typeof rawResult === "function") {
      return { ok: false, expression: original, error: "Ifoda qiymat qaytarmadi." };
    }
    const result = formatExactResult(rawResult);
    return { ok: true, expression: original, result };
  } catch (err) {
    return {
      ok: false,
      expression: original,
      error: err instanceof Error ? err.message.slice(0, 160) : "Hisoblab bo'lmadi.",
    };
  }
}

/**
 * Returns true if the message looks like a math, calculation, equation,
 * physics, chemistry stoichiometry, percentage, or numerical problem.
 */
export function isMathHeavyQuery(text: string): boolean {
  const s = String(text || "").trim();
  if (!s) return false;
  // Direct arithmetic / algebraic operators between numbers or variables
  if (/\d\s*[+\-*/×÷^%]\s*\d/.test(s)) return true;
  if (/\b\d*[a-zA-Z]\s*[+\-*/^]\s*\d|\d\s*[+\-*/^]\s*\d*[a-zA-Z]/.test(s)) return true;
  if (/(?:^|\s)[a-zA-Z]\s*=\s*-?\d/.test(s)) return true;
  if (/[√π∑∫∞≈≠≤≥±²³]/.test(s)) return true;
  if (/\\(?:frac|sqrt|int|sum|prod|lim|sin|cos|tan|log|ln|times|div|cdot)/.test(s)) return true;
  if (/\b(?:sin|cos|tan|cot|sec|csc|asin|acos|atan|sqrt|cbrt|log|ln|exp|abs|factorial|derivative)\s*\(/i.test(s)) {
    return true;
  }
  if (/\d\s*(?:km|cm|mm|mg|kg|lb|mi|ft|in|deg|rad|celsius|fahrenheit|mph)\s+(?:to|in)\s+[a-z]/i.test(s)) {
    return true;
  }
  // Multilingual math & science calculation keywords
  if (
    /\b(hisobla|nechta|necha|qancha|tenglama|ildiz|hosila|integral|foiz|daraja|kasr|kopaytir|ko'paytir|bolish|bo'lish|ayirish|qoshish|qo'shish|yech|yeching|logarifm|sinus|kosinus|tangens|faktorial|yuza|hajm|perimetr|massa|tezlik|energiya|bosim|kuch|molyar|formula|soni|natija|summasi|o'rtacha|ortacha|calculate|compute|solve|equation|derivative|integral|percent|percentage|factorial|logarithm|square root|average|median|convert|вычисли|реши|уравнение|процент|корень|производн|интеграл|логарифм|факториал|площадь|объем|периметр|среднее)\b/i.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Attempts to extract and evaluate a pure arithmetic expression straight from
 * the user's message so simple/direct calculations are verified instantaneously.
 */
export function detectDirectMathResult(text: string): MathEvalResult | null {
  const trimmed = String(text || "").trim().replace(/\?+$/, "").replace(/=+$/, "").trim();
  if (!trimmed || trimmed.length > 160) return null;

  // Strip common short Uzbek/English/Russian calculation prefixes
  const stripped = trimmed
    .replace(
      /^(?:hisobla(?:b\s*ber)?|yech(?:ib\s*ber)?|calculate|compute|solve|what\s+is|eval|вычисли|посчитай|сколько\s+будет)[:\s]+/i,
      ""
    )
    .trim();

  // Candidate looks strictly like a math expression (digits, ops, parens, known math fn names)
  if (
    /\d/.test(stripped) &&
    /[+\-*/×÷^%√!]|sqrt|sin|cos|tan|log|ln|pi|to\s+[a-z]/i.test(stripped) &&
    /^[0-9a-zA-Z\s+\-*/×÷^%().,_!√π²³−–—]+$/.test(stripped)
  ) {
    const res = evaluateMathExpression(stripped);
    if (res.ok && res.result !== undefined && res.result !== "") {
      return res;
    }
  }
  return null;
}

export const CALCULATE_TOOL_DECLARATION = {
  type: "function" as const,
  name: "calculate",
  description:
    "Exact 64-digit BigNumber scientific calculator powered by mathjs. ALWAYS call this tool for ANY arithmetic, multiplication, division, subtraction, addition, power, root, logarithm, percentage, trigonometry, factorial, unit conversion, or symbolic derivative (e.g. 'derivative(x^3+2x, x)'). Never do mental math when this tool is available.",
  parameters: {
    type: "object",
    properties: {
      expression: {
        type: "string",
        description:
          "Mathematical expression to evaluate accurately, e.g. '123456789 * 987654321', '0.1 + 0.2', 'sqrt(2) * 15^3', '15% of 480000', '5 km to m', 'sin(30 deg)', 'derivative(x^3 + 2*x, x)'.",
      },
    },
    required: ["expression"],
  },
};
