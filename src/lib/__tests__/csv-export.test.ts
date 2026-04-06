import { describe, it, expect, vi } from "vitest";

// Test CSV generation logic (without DOM download)
function generateCSV(data: Record<string, unknown>[]): string {
  if (data.length === 0) return "";
  const headers = Object.keys(data[0]);
  const rows = data.map((row) =>
    headers
      .map((h) => {
        const val = row[h];
        const str = val === null || val === undefined ? "" : String(val);
        if (str.includes(",") || str.includes("\n") || str.includes('"')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      })
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

describe("CSV export", () => {
  it("generates correct headers", () => {
    const csv = generateCSV([{ Dan: "01.01", Promet: 1000, Narudzbine: 5 }]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("Dan,Promet,Narudzbine");
  });

  it("generates correct data rows", () => {
    const csv = generateCSV([
      { Dan: "01.01", Promet: 1000, Narudzbine: 5 },
      { Dan: "02.01", Promet: 2000, Narudzbine: 10 },
    ]);
    const lines = csv.split("\n");
    expect(lines.length).toBe(3); // header + 2 rows
    expect(lines[1]).toBe("01.01,1000,5");
    expect(lines[2]).toBe("02.01,2000,10");
  });

  it("escapes values with commas", () => {
    const csv = generateCSV([{ Stavka: "Pica, velika", Cena: 500 }]);
    const lines = csv.split("\n");
    expect(lines[1]).toBe('"Pica, velika",500');
  });

  it("escapes values with quotes", () => {
    const csv = generateCSV([{ Stavka: 'Burger "special"', Cena: 300 }]);
    const lines = csv.split("\n");
    expect(lines[1]).toBe('"Burger ""special""",300');
  });

  it("handles null and undefined values", () => {
    const csv = generateCSV([{ A: null, B: undefined, C: "ok" }]);
    const lines = csv.split("\n");
    expect(lines[1]).toBe(",,ok");
  });

  it("returns empty string for empty array", () => {
    expect(generateCSV([])).toBe("");
  });
});
