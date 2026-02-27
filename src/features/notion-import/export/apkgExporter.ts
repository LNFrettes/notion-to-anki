import JSZip from "jszip";
import initSqlJs from "sql.js";
import sqlWasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import type { AnkiCard, MediaAsset } from "../types";

const FIELD_SEPARATOR = "\u001f";

type SqlJsModule = Awaited<ReturnType<typeof initSqlJs>>;

function normalizeDeckName(deckName: string): string {
  const normalized = deckName.trim();
  return normalized.length > 0 ? normalized : "Deck Notion";
}

function validateExportInput(cards: AnkiCard[], deckName: string): void {
  if (!deckName.trim()) {
    throw new Error("El nombre del mazo no puede estar vacío.");
  }

  if (cards.length === 0) {
    throw new Error("No hay tarjetas seleccionadas para exportar.");
  }

  const hasInvalidCard = cards.some(
    (card) => card.front.trim().length === 0 || card.back.trim().length === 0,
  );

  if (hasInvalidCard) {
    throw new Error("Hay tarjetas con frente o reverso vacío.");
  }
}

function buildDeckConfig(deckName: string, deckId: number) {
  return {
    [deckId]: {
      desc: "",
      name: deckName,
      extendRev: 50,
      usn: -1,
      collapsed: false,
      newToday: [0, 0],
      timeToday: [0, 0],
      dyn: 0,
      extendNew: 10,
      conf: 1,
      revToday: [0, 0],
      lrnToday: [0, 0],
      id: deckId,
      mod: Math.floor(Date.now() / 1000),
    },
  };
}

function buildModelConfig(deckName: string, deckId: number, modelId: number) {
  return {
    [modelId]: {
      veArs: [],
      name: deckName,
      tags: [],
      did: deckId,
      usn: -1,
      req: [[0, "all", [0]]],
      flds: [
        {
          name: "Front",
          media: [],
          sticky: false,
          rtl: false,
          ord: 0,
          font: "Arial",
          size: 20,
        },
        {
          name: "Back",
          media: [],
          sticky: false,
          rtl: false,
          ord: 1,
          font: "Arial",
          size: 20,
        },
      ],
      sortf: 0,
      latexPre:
        "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
      tmpls: [
        {
          name: "Card 1",
          qfmt: "{{Front}}",
          did: null,
          bafmt: "",
          afmt: '{{FrontSide}}\n\n<hr id="answer">\n\n{{Back}}',
          ord: 0,
          bqfmt: "",
        },
      ],
      latexPost: "\\end{document}",
      type: 0,
      id: modelId,
      css: ".card { font-family: arial; font-size: 20px; text-align: center; color: black; background-color: white; }",
      mod: Math.floor(Date.now() / 1000),
    },
  };
}

function createCollectionDatabase(db: InstanceType<SqlJsModule["Database"]>) {
  db.run(`
    CREATE TABLE col (
      id integer primary key,
      crt integer not null,
      mod integer not null,
      scm integer not null,
      ver integer not null,
      dty integer not null,
      usn integer not null,
      ls integer not null,
      conf text not null,
      models text not null,
      decks text not null,
      dconf text not null,
      tags text not null
    );

    CREATE TABLE notes (
      id integer primary key,
      guid text not null,
      mid integer not null,
      mod integer not null,
      usn integer not null,
      tags text not null,
      flds text not null,
      sfld integer not null,
      csum integer not null,
      flags integer not null,
      data text not null
    );

    CREATE TABLE cards (
      id integer primary key,
      nid integer not null,
      did integer not null,
      ord integer not null,
      mod integer not null,
      usn integer not null,
      type integer not null,
      queue integer not null,
      due integer not null,
      ivl integer not null,
      factor integer not null,
      reps integer not null,
      lapses integer not null,
      left integer not null,
      odue integer not null,
      odid integer not null,
      flags integer not null,
      data text not null
    );

    CREATE TABLE revlog (
      id integer primary key,
      cid integer not null,
      usn integer not null,
      ease integer not null,
      ivl integer not null,
      lastIvl integer not null,
      factor integer not null,
      time integer not null,
      type integer not null
    );

    CREATE TABLE graves (
      usn integer not null,
      oid integer not null,
      type integer not null
    );

    CREATE INDEX ix_notes_usn on notes (usn);
    CREATE INDEX ix_cards_usn on cards (usn);
    CREATE INDEX ix_revlog_usn on revlog (usn);
    CREATE INDEX ix_cards_nid on cards (nid);
    CREATE INDEX ix_cards_sched on cards (did, queue, due);
    CREATE INDEX ix_revlog_cid on revlog (cid);
    CREATE INDEX ix_notes_csum on notes (csum);
  `);
}

async function sha1Hex(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function toAnkiTags(tags: string) {
  const normalized = tags
    .split(/\s+/)
    .map((tag) => tag.trim().replaceAll(" ", "_"))
    .filter(Boolean);

  if (!normalized.length) {
    return "";
  }

  return ` ${normalized.join(" ")} `;
}

export async function buildApkgBlob(
  cards: AnkiCard[],
  deckName: string,
  mediaAssets: MediaAsset[],
) {
  validateExportInput(cards, deckName);
  const normalizedDeckName = normalizeDeckName(deckName);

  const SQL = await initSqlJs({
    locateFile: () => sqlWasmUrl,
  });

  const db = new SQL.Database();
  createCollectionDatabase(db);

  const now = Date.now();
  const nowSeconds = Math.floor(now / 1000);
  const deckId = now;
  const modelId = now + 1;

  const colConfig = {
    nextPos: 1,
    estTimes: true,
    activeDecks: [deckId],
    sortType: "noteFld",
    timeLim: 0,
    sortBackwards: false,
    addToCur: true,
    curDeck: deckId,
    newBury: true,
    newSpread: 0,
    dueCounts: true,
    curModel: String(modelId),
    collapseTime: 1200,
  };

  const deckConfig = {
    1: {
      name: "Default",
      replayq: true,
      lapse: {
        leechFails: 8,
        minInt: 1,
        delays: [10],
        leechAction: 0,
        mult: 0,
      },
      rev: {
        perDay: 100,
        fuzz: 0.05,
        ivlFct: 1,
        maxIvl: 36500,
        ease4: 1.3,
        bury: true,
        minSpace: 1,
      },
      timer: 0,
      maxTaken: 60,
      usn: 0,
      new: {
        perDay: 20,
        delays: [1, 10],
        separate: true,
        ints: [1, 4, 7],
        initialFactor: 2500,
        bury: true,
        order: 1,
      },
      mod: nowSeconds,
      id: 1,
      autoplay: true,
    },
  };

  const insertCol = db.prepare(`
    INSERT INTO col (
      id,
      crt,
      mod,
      scm,
      ver,
      dty,
      usn,
      ls,
      conf,
      models,
      decks,
      dconf,
      tags
    ) VALUES (
      $id,
      $crt,
      $mod,
      $scm,
      $ver,
      $dty,
      $usn,
      $ls,
      $conf,
      $models,
      $decks,
      $dconf,
      $tags
    );
  `);

  insertCol.run({
    $id: 1,
    $crt: nowSeconds,
    $mod: now,
    $scm: now,
    $ver: 11,
    $dty: 0,
    $usn: 0,
    $ls: 0,
    $conf: JSON.stringify(colConfig),
    $models: JSON.stringify(
      buildModelConfig(normalizedDeckName, deckId, modelId),
    ),
    $decks: JSON.stringify(buildDeckConfig(normalizedDeckName, deckId)),
    $dconf: JSON.stringify(deckConfig),
    $tags: JSON.stringify({}),
  });

  insertCol.free();

  const insertNote = db.prepare(`
    INSERT INTO notes (
      id,
      guid,
      mid,
      mod,
      usn,
      tags,
      flds,
      sfld,
      csum,
      flags,
      data
    ) VALUES (
      $id,
      $guid,
      $mid,
      $mod,
      $usn,
      $tags,
      $flds,
      $sfld,
      $csum,
      $flags,
      $data
    );
  `);

  const insertCard = db.prepare(`
    INSERT INTO cards (
      id,
      nid,
      did,
      ord,
      mod,
      usn,
      type,
      queue,
      due,
      ivl,
      factor,
      reps,
      lapses,
      left,
      odue,
      odid,
      flags,
      data
    ) VALUES (
      $id,
      $nid,
      $did,
      $ord,
      $mod,
      $usn,
      $type,
      $queue,
      $due,
      $ivl,
      $factor,
      $reps,
      $lapses,
      $left,
      $odue,
      $odid,
      $flags,
      $data
    );
  `);

  for (let index = 0; index < cards.length; index += 1) {
    const card = cards[index];
    const noteId = now * 1000 + index * 2;
    const cardId = noteId + 1;
    const noteGuid = await sha1Hex(`${deckId}${card.front}${card.back}`);
    const csum = Number.parseInt(
      (await sha1Hex(`${card.front}${FIELD_SEPARATOR}${card.back}`)).slice(
        0,
        8,
      ),
      16,
    );

    insertNote.run({
      $id: noteId,
      $guid: noteGuid,
      $mid: modelId,
      $mod: nowSeconds,
      $usn: -1,
      $tags: toAnkiTags(card.tags),
      $flds: `${card.front}${FIELD_SEPARATOR}${card.back}`,
      $sfld: card.front,
      $csum: csum,
      $flags: 0,
      $data: "",
    });

    insertCard.run({
      $id: cardId,
      $nid: noteId,
      $did: deckId,
      $ord: 0,
      $mod: nowSeconds,
      $usn: -1,
      $type: 0,
      $queue: 0,
      $due: index + 1,
      $ivl: 0,
      $factor: 0,
      $reps: 0,
      $lapses: 0,
      $left: 0,
      $odue: 0,
      $odid: 0,
      $flags: 0,
      $data: "",
    });
  }

  insertNote.free();
  insertCard.free();

  const zip = new JSZip();
  zip.file("collection.anki2", db.export());

  const mediaMap: Record<string, string> = {};

  for (let index = 0; index < mediaAssets.length; index += 1) {
    const asset = mediaAssets[index];
    mediaMap[String(index)] = asset.fileName;
    zip.file(String(index), await asset.blob.arrayBuffer());
  }

  zip.file("media", JSON.stringify(mediaMap));

  db.close();

  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
  });
}
