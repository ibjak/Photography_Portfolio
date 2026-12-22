import sharp from "sharp";

// Keep only the photographer's credit, rights and published English caption.
// Never pass through camera EXIF, Lightroom history or embedded thumbnails.
function creditSegment(xmp, caption) {
  const creator = /<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]*)<\/rdf:li>/.exec(xmp)?.[1];
  const rights = /<dc:rights>[\s\S]*?<rdf:li[^>]*>([^<]*)<\/rdf:li>/.exec(xmp)?.[1];
  const description = caption
    ?.replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  const fields = [
    creator &&
      `<dc:creator><rdf:Seq><rdf:li>${creator}</rdf:li></rdf:Seq></dc:creator>`,
    rights &&
      `<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${rights}</rdf:li></rdf:Alt></dc:rights>`,
    description &&
      `<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${description}</rdf:li></rdf:Alt></dc:description>`,
  ].filter(Boolean);
  if (!fields.length) return Buffer.alloc(0);

  const payload = Buffer.from(
    'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/">' +
      '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
      '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
      fields.join("") + "</rdf:Description></rdf:RDF></x:xmpmeta>",
  );
  const header = Buffer.from([0xff, 0xe1, 0, 0]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

// The longest side a visitor can ever be shown (see deviceSizes in
// next.config.ts). Larger exports get a smaller web copy.
const MAX_SIDE = 2560;

export function webSize({ width, height }) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function webPhoto(source, caption) {
  const { autoOrient, xmp } = await sharp(source).metadata();
  const size = webSize(autoOrient);
  const jpeg =
    size.width === autoOrient.width
      ? source
      : await sharp(source)
          .autoOrient()
          .resize({ ...size, fit: "fill" })
          .keepIccProfile()
          .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
          .toBuffer();
  const { orientation } = await sharp(jpeg).metadata();
  const parts = [jpeg.subarray(0, 2)];
  if (orientation && orientation !== 1) {
    // Minimal EXIF with just the orientation tag for rotated exports.
    const exif = Buffer.from(
      "ffe1002245786966000049492a0008000000010012010300010000000100000000000000",
      "hex",
    );
    exif.writeUInt16LE(orientation, 28);
    parts.push(exif);
  }
  parts.push(creditSegment(xmp?.toString("utf8") ?? "", caption));

  // From here the JPEG data is copied, never recompressed. Check every scan so
  // progressive files cannot carry extra metadata between scans.
  let offset = 2;
  while (offset < jpeg.length) {
    if (jpeg[offset] !== 0xff) throw new Error("Invalid JPEG marker");
    const marker = jpeg[offset + 1];
    if (marker === 0xd9) {
      parts.push(jpeg.subarray(offset, offset + 2));
      return Buffer.concat(parts);
    }
    if (marker === 0xff) {
      offset++;
      continue;
    }
    const length = jpeg.readUInt16BE(offset + 2);
    let end = offset + 2 + length;
    if (length < 2 || end > jpeg.length) throw new Error("Invalid JPEG segment");
    if (marker === 0xda) {
      // Entropy-coded bytes include escaped 0xff and restart markers.
      while (true) {
        end = jpeg.indexOf(0xff, end);
        if (end < 0) throw new Error("Incomplete JPEG scan");
        const code = jpeg[end + 1];
        if (code !== 0 && (code < 0xd0 || code > 0xd7)) break;
        end += 2;
      }
    }
    const isMetadata = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    const isProfile =
      marker === 0xe2 &&
      jpeg.toString("ascii", offset + 4, offset + 16) === "ICC_PROFILE\0";
    const isAdobe =
      marker === 0xee && length === 14 &&
      jpeg.toString("ascii", offset + 4, offset + 9) === "Adobe";
    if (!isMetadata || isProfile || isAdobe) parts.push(jpeg.subarray(offset, end));
    offset = end;
  }
  throw new Error("Missing end of JPEG");
}
