// Minimal .xlsx reader for the browser (no dependency): unzips the file with DecompressionStream and reads every
// worksheet as a grid of strings. Formulas give their last saved value. Enough for importing a driver's sheet.

type Entry = { name: string; method: number; compSize: number; localOffset: number };

function zipEntries(buf: ArrayBuffer): Entry[] {
  const dv = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("This is not an .xlsx file");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out: Entry[] = [];
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const compSize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commentLen = dv.getUint16(p + 32, true);
    const localOffset = dv.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    out.push({ name, method, compSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function readEntry(buf: ArrayBuffer, e: Entry): Promise<string> {
  const dv = new DataView(buf);
  const start = e.localOffset + 30 + dv.getUint16(e.localOffset + 26, true) + dv.getUint16(e.localOffset + 28, true);
  const data = new Uint8Array(buf, start, e.compSize);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8) throw new Error("Unsupported compression in file");
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

const colIndex = (ref: string) => {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

export type SheetTab = { name: string; rows: string[][] };

export async function readXlsx(buf: ArrayBuffer): Promise<SheetTab[]> {
  const entries = zipEntries(buf);
  const get = async (name: string) => { const e = entries.find((x) => x.name === name); return e ? readEntry(buf, e) : null; };
  const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");

  const shared: string[] = [];
  const ss = await get("xl/sharedStrings.xml");
  if (ss) for (const si of Array.from(parse(ss).getElementsByTagName("si"))) shared.push(Array.from(si.getElementsByTagName("t")).map((t) => t.textContent ?? "").join(""));

  const wb = parse((await get("xl/workbook.xml")) ?? "");
  const rels = parse((await get("xl/_rels/workbook.xml.rels")) ?? "");
  const target = new Map(Array.from(rels.getElementsByTagName("Relationship")).map((r) => [r.getAttribute("Id"), r.getAttribute("Target") ?? ""]));
  const tabs: SheetTab[] = [];
  for (const s of Array.from(wb.getElementsByTagName("sheet"))) {
    const rid = s.getAttribute("r:id") ?? s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    let t = target.get(rid) ?? "";
    if (!t) continue;
    t = t.startsWith("/") ? t.slice(1) : `xl/${t.replace(/^\.\//, "")}`;
    const xml = await get(t);
    if (!xml) continue;
    const rows: string[][] = [];
    for (const r of Array.from(parse(xml).getElementsByTagName("row"))) {
      const ri = Number(r.getAttribute("r") ?? rows.length + 1) - 1;
      const line: string[] = [];
      for (const c of Array.from(r.getElementsByTagName("c"))) {
        const ref = c.getAttribute("r");
        const ci = ref ? colIndex(ref) : line.length;
        const type = c.getAttribute("t");
        const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
        let val = v;
        if (type === "s") val = shared[Number(v)] ?? "";
        else if (type === "inlineStr") val = Array.from(c.getElementsByTagName("t")).map((x) => x.textContent ?? "").join("");
        else if (type === "b") val = v === "1" ? "TRUE" : "FALSE";
        line[ci] = val;
      }
      rows[ri] = Array.from(line, (x) => x ?? "");
    }
    tabs.push({ name: s.getAttribute("name") ?? "Sheet", rows: Array.from(rows, (x) => x ?? []) });
  }
  return tabs;
}

/** Turn a tab into tab-separated text, the same as copying it from Google Sheets. */
export const tabToTsv = (t: SheetTab) => t.rows.map((r) => r.join("\t")).join("\n");
