// Safe arithmetic evaluator used as a Gemini "tool" so the model never has to do
// maths in its head. Supports + - * / % ^ and parentheses. No eval().

export function evaluateExpression(input: string): number {
  const src = input.replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  if (!src || src.length > 200) throw new Error("Invalid expression");
  let pos = 0;

  const peek = () => src[pos];

  function parseExpr(): number {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = src[pos++];
      const r = parseTerm();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function parseTerm(): number {
    let v = parseUnary();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = src[pos++];
      const r = parseUnary();
      if (op === "*") v *= r;
      else if (op === "/") {
        if (r === 0) throw new Error("Division by zero");
        v /= r;
      } else v %= r;
    }
    return v;
  }
  function parsePower(): number {
    const base = parseAtom();
    if (peek() === "^") {
      pos++;
      return Math.pow(base, parseUnary()); // right-associative; allows 2^-1
    }
    return base;
  }
  function parseUnary(): number {
    if (peek() === "-") {
      pos++;
      return -parseUnary();
    }
    if (peek() === "+") {
      pos++;
      return parseUnary();
    }
    return parsePower();
  }
  function parseAtom(): number {
    if (peek() === "(") {
      pos++;
      const v = parseExpr();
      if (peek() !== ")") throw new Error("Missing closing parenthesis");
      pos++;
      return v;
    }
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(src.slice(pos));
    if (!m) throw new Error("Invalid expression");
    pos += m[0].length;
    return parseFloat(m[0]);
  }

  const result = parseExpr();
  if (pos !== src.length) throw new Error("Invalid expression");
  if (!Number.isFinite(result)) throw new Error("Result is not a finite number");
  return Math.round((result + Number.EPSILON) * 1e6) / 1e6;
}
