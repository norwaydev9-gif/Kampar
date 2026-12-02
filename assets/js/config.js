// Em desenvolvimento local, o frontend e a API mock são servidos pelo mesmo
// servidor (mock-server/server.js): usa caminho relativo para os cookies de
// sessão funcionarem. Em produção mantém-se o Worker da Cloudflare.
const IS_LOCAL_DEV =
  location.hostname === "127.0.0.1" ||
  location.hostname === "localhost" ||
  location.hostname === "0.0.0.0";

const API_BASE = IS_LOCAL_DEV
  ? ""
  : "https://kampar-api.sitemz.workers.dev";

function kamparFormatFullMZN(value) {
  const amount = Number(value) || 0;
  return `${amount.toLocaleString("pt-MZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}\u00a0MZN`;
}

function kamparFormatCompactMZN(value) {
  const amount = Number(value) || 0;
  const absAmount = Math.abs(amount);
  const units = [
    { threshold: 1e9, suffix: "B", divisor: 1e9 },
    { threshold: 1e6, suffix: "M", divisor: 1e6 },
    { threshold: 1e4, suffix: "K", divisor: 1e3 },
  ];
  const unit = units.find((item) => absAmount >= item.threshold);
  if (!unit) return kamparFormatFullMZN(amount);

  const compact = (amount / unit.divisor).toLocaleString("pt-MZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
  return `${compact}${unit.suffix}\u00a0MZN`;
}
