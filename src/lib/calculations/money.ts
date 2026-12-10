const MONEY_SCALE = BigInt(100);
const RATE_SCALE = BigInt(10_000);
const LINE_AMOUNT_DIVISOR = BigInt(1_000_000);
const LINE_AMOUNT_HALF = BigInt(500_000);
const MAX_MONEY_MINOR = BigInt("999999999999999999");

function parseScaledDecimal(
  value: string,
  scale: bigint,
  fractionDigits: number,
  integerDigits: number,
  label: string,
): bigint {
  const normalized = value.trim();
  const pattern = new RegExp(`^(\\d+)(?:\\.(\\d{1,${fractionDigits}}))?$`);
  const match = pattern.exec(normalized);
  if (!match || normalized.length > integerDigits + fractionDigits + 16) {
    throw new Error(`Invalid ${label}.`);
  }

  const whole = match[1].replace(/^0+(?=\d)/, "");
  const fraction = match[2] ?? "";
  if (whole.length > integerDigits) {
    throw new Error(`Invalid ${label}.`);
  }
  const paddedFraction = fraction.padEnd(fractionDigits, "0");
  return BigInt(whole) * scale + BigInt(paddedFraction || "0");
}

export function parseMoneyMinor(value: string): bigint {
  return parseScaledDecimal(value, MONEY_SCALE, 2, 16, "monetary value");
}

export function parseQuantityUnits(value: string): bigint {
  return parseScaledDecimal(value, RATE_SCALE, 4, 14, "quantity");
}

export function parseRateUnits(value: string): bigint {
  return parseScaledDecimal(value, RATE_SCALE, 4, 14, "rate");
}

export function minorToDecimalMinorUnits(value: bigint): string {
  const magnitude=value<0? -value:value;
  const whole = magnitude / MONEY_SCALE;
  const fraction = (magnitude % MONEY_SCALE).toString().padStart(2, "0");
  return `${value<0?"-":""}${whole}.${fraction}`;
}

export function calculateLineAmount(quantity: string, rate: string): bigint {
  if (!quantity.trim() || !rate.trim()) return BigInt(0);

  const quantityUnits = parseQuantityUnits(quantity);
  const rateUnits = parseRateUnits(rate);
  const amount = (quantityUnits * rateUnits + LINE_AMOUNT_HALF) / LINE_AMOUNT_DIVISOR;
  if (amount > MAX_MONEY_MINOR) throw new Error("Line amount exceeds the supported financial range.");
  return amount;
}

export function sumAmounts(amounts: readonly bigint[]): bigint {
  const total = amounts.reduce((sum, amount) => sum + amount, BigInt(0));
  if (total > MAX_MONEY_MINOR) throw new Error("Total exceeds the supported financial range.");
  return total;
}

export function amountInWords(minorUnits: bigint): string {
  const words = ["Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
  const tens = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];

  function underThousand(value: bigint): string {
    if (value < BigInt(20)) return words[Number(value)];
    if (value < BigInt(100)) {
      const ten = Number(value / BigInt(10));
      const remainder = Number(value % BigInt(10));
      return `${tens[ten]}${remainder ? ` ${words[remainder]}` : ""}`;
    }

    const hundreds = Number(value / BigInt(100));
    const remainder = value % BigInt(100);
    return `${words[hundreds]} Hundred${remainder ? ` ${underThousand(remainder)}` : ""}`;
  }

  function underIndianScale(value: bigint): string {
    if (value < BigInt(1000)) return underThousand(value);

    if (value < BigInt(100_000)) {
      const remainder = value % BigInt(1000);
      return `${underThousand(value / BigInt(1000))} Thousand${remainder ? ` ${underThousand(remainder)}` : ""}`;
    }

    if (value < BigInt(10_000_000)) {
      const remainder = value % BigInt(100_000);
      return `${underThousand(value / BigInt(100_000))} Lakh${remainder ? ` ${underIndianScale(remainder)}` : ""}`;
    }

    const remainder = value % BigInt(10_000_000);
    return `${underIndianScale(value / BigInt(10_000_000))} Crore${remainder ? ` ${underIndianScale(remainder)}` : ""}`;
  }

  if (minorUnits < BigInt(0)) throw new Error("Amount in words requires a non-negative amount.");
  const rupees = minorUnits / MONEY_SCALE;
  const paisa = minorUnits % MONEY_SCALE;
  const amount = `${underIndianScale(rupees)} Rupees`;
  return paisa ? `${amount} and ${underThousand(paisa)} Paisa` : `${amount} Only`;
}

export function formatPkr(minorUnits: bigint): string {
  const magnitude=minorUnits<0? -minorUnits:minorUnits;
  const whole = magnitude / MONEY_SCALE;
  const fraction = (magnitude % MONEY_SCALE).toString().padStart(2, "0");
  return `Rs. ${minorUnits<0?"-":""}${whole.toLocaleString("en-PK")}.${fraction}`;
}

export function formatPkrRate(value: string): string {
  const rateUnits = parseRateUnits(value);
  let fraction = (rateUnits % RATE_SCALE).toString().padStart(4, "0");
  while (fraction.length > 2 && fraction.endsWith("0")) {
    fraction = fraction.slice(0, -1);
  }
  return `Rs. ${(rateUnits / RATE_SCALE).toLocaleString("en-PK")}.${fraction}`;
}
