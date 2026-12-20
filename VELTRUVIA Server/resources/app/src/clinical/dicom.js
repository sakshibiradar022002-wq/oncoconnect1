// ═══════════════════════════════════════════════════════════════════════
// DICOM — minimal Part-10 metadata reader (pure, testable).
// ═══════════════════════════════════════════════════════════════════════
// The imaging module could open a .dcm a human had uploaded, but no scanner
// or PACS could hand it one: there was no network receive path and no way to
// read the study/series identifiers out of the file. This reads exactly the
// elements required to file a study (patient id, study/series/SOP UIDs,
// modality, dates) and refuses anything it cannot parse instead of guessing.
//
// It does not decode pixels and does not implement DIMSE C-STORE; the HTTP
// DICOMweb route (STOW-RS) uses this reader as its front door.

export const WANTED = {
  '0008,0018': 'sopInstanceUid',
  '0008,0020': 'studyDate',
  '0008,0021': 'seriesDate',
  '0008,0060': 'modality',
  '0008,1030': 'studyDescription',
  '0010,0010': 'patientName',
  '0010,0020': 'patientId',
  '0010,0030': 'patientBirthDate',
  '0020,000D': 'studyInstanceUid',
  '0020,000E': 'seriesInstanceUid',
  '0020,0011': 'seriesNumber',
  '0020,0013': 'instanceNumber',
  '0028,0010': 'rows',
  '0028,0011': 'columns',
  '0028,0030': 'pixelSpacing',
  '0008,0070': 'manufacturer',
  '0008,1090': 'manufacturerModel',
};

const LONG_VR = new Set(['OB', 'OD', 'OF', 'OL', 'OV', 'OW', 'SQ', 'UC', 'UN', 'UR', 'UT']);
export const EXPLICIT_LE = '1.2.840.10008.1.2.1';
export const IMPLICIT_LE = '1.2.840.10008.1.2';

const tagKey = (g, e) => g.toString(16).padStart(4, '0').toUpperCase() + ',' + e.toString(16).padStart(4, '0').toUpperCase();

function decodeValue(buf, vr) {
  const s = buf.toString('latin1');
  // UIDs and strings use the default character set; strip NULs and padding.
  return s.replace(/\0/g, '').trim();
}

/**
 * Read metadata from a DICOM Part-10 byte buffer.
 * @returns {{ ok:boolean, error?:string, transferSyntax?:string, tags:object }}
 */
export function readDicomMetadata(buf) {
  const tags = {};
  if (!Buffer.isBuffer(buf) || buf.length < 132) {
    return { ok: false, error: 'File is too small to be a DICOM Part-10 file.', tags };
  }
  if (buf.toString('latin1', 128, 132) !== 'DICM') {
    return { ok: false, error: 'Missing the DICM prefix at byte 128 — this is not a Part-10 DICOM file (DICOMDIR/raw datasets are not accepted).', tags };
  }

  let pos = 132;
  let transferSyntax = null;

  // ── File meta group (0002) is always explicit VR little endian ──
  while (pos + 8 <= buf.length) {
    const group = buf.readUInt16LE(pos);
    if (group !== 0x0002) break;
    const element = buf.readUInt16LE(pos + 2);
    const vr = buf.toString('latin1', pos + 4, pos + 6);
    if (!/^[A-Z]{2}$/.test(vr)) break;
    let len, valueStart;
    if (LONG_VR.has(vr)) {
      if (pos + 12 > buf.length) break;
      len = buf.readUInt32LE(pos + 8);
      valueStart = pos + 12;
    } else {
      len = buf.readUInt16LE(pos + 6);
      valueStart = pos + 8;
    }
    if (!Number.isFinite(len) || valueStart + len > buf.length) break;
    if (tagKey(group, element) === '0002,0010') {
      transferSyntax = buf.toString('latin1', valueStart, valueStart + len).replace(/\0/g, '').trim();
    }
    pos = valueStart + len;
  }

  const explicit = transferSyntax !== IMPLICIT_LE;
  const wanted = new Set(Object.keys(WANTED));
  const found = new Set();
  let guard = 0;

  while (pos + 8 <= buf.length && guard++ < 200000) {
    const group = buf.readUInt16LE(pos);
    const element = buf.readUInt16LE(pos + 2);
    let vr, len, valueStart;

    if (explicit) {
      vr = buf.toString('latin1', pos + 4, pos + 6);
      if (!/^[A-Z]{2}$/.test(vr)) {
        // Item / sequence delimiter or a corrupt stream: cannot continue safely.
        break;
      }
      if (LONG_VR.has(vr)) {
        if (pos + 12 > buf.length) break;
        len = buf.readUInt32LE(pos + 8);
        valueStart = pos + 12;
      } else {
        len = buf.readUInt16LE(pos + 6);
        valueStart = pos + 8;
      }
    } else {
      len = buf.readUInt32LE(pos + 4);
      valueStart = pos + 8;
      vr = 'UN';
    }

    if (!Number.isFinite(len)) break;
    // Undefined length (0xFFFFFFFF) means an encapsulated sequence; we cannot
    // walk into it without a full parser, so stop here and report what we have.
    if (len === 0xFFFFFFFF) break;
    if (valueStart + len > buf.length) {
      return { ok: false, error: 'DICOM element length runs past the end of the file — truncated or corrupt.', tags };
    }

    const key = tagKey(group, element);
    if (wanted.has(key) && !found.has(key)) {
      tags[WANTED[key]] = decodeValue(buf.subarray(valueStart, valueStart + len), vr);
      found.add(key);
    }

    pos = valueStart + len;
    // Pixel data (7FE0,0010) is the last thing we need to step over; once all
    // wanted tags are collected we can stop instead of reading the image.
    if (key === '7FE0,0010') break;
    if (found.size === wanted.size) break;
  }

  if (!tags.sopInstanceUid || !tags.studyInstanceUid || !tags.patientId) {
    return {
      ok: false,
      error: 'Missing required identifiers (SOP Instance UID, Study Instance UID or Patient ID).',
      transferSyntax, tags,
    };
  }
  return { ok: true, transferSyntax, tags };
}
