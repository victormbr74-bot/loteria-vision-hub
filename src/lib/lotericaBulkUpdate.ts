import { jsonToWorkbook, readExcel, sheetToJson, writeFile } from "@/lib/excelCompat";
import { normalizeCodUlTerm } from "@/lib/lotericaCodUl";
import type { Database } from "@/integrations/supabase/types";

type LotericaRow = Database["public"]["Tables"]["lotericas"]["Row"];
type LotericaUpdate = Database["public"]["Tables"]["lotericas"]["Update"];

type EditableColumnKey =
  | "nome_loterica"
  | "ccto_oi"
  | "ccto_oemp"
  | "designacao_nova"
  | "operadora"
  | "ip_nat"
  | "ip_wan"
  | "loopback_wan"
  | "loopback_lan"
  | "endereco"
  | "contato"
  | "status"
  | "cidade"
  | "uf";

type BulkColumnField = {
  kind: "column";
  key: EditableColumnKey;
  label: string;
  aliases: string[];
  rawAliases?: string[];
  rawTargetKey?: string;
};

type BulkRawField = {
  kind: "raw";
  key: string;
  label: string;
  aliases: string[];
  rawTargetKey?: string;
};

type BulkField = BulkColumnField | BulkRawField;

export interface ParsedLotericaBulkUpdateFile {
  rows: Record<string, unknown>[];
  sheetName: string;
  workbookSheets: string[];
}

export interface LotericaBulkUpdatePlanItem {
  codUl: string;
  sourceRowNumbers: number[];
  changes: LotericaUpdate;
  beforeChanges: Record<string, unknown>;
  changedFields: string[];
}

export interface LotericaBulkUpdatePlan {
  totalRows: number;
  rowsWithCodUl: number;
  rowsWithoutActionableData: number;
  invalidRows: Array<{ rowNumber: number; reason: string }>;
  notFoundCodes: string[];
  unchangedCodes: string[];
  items: LotericaBulkUpdatePlanItem[];
}

export interface LotericaBulkUpdateApplySummary {
  mode: "direct" | "approval";
  totalRows: number;
  rowsWithCodUl: number;
  rowsWithoutActionableData: number;
  prepared: number;
  applied: number;
  notFound: number;
  unchanged: number;
  invalidRows: number;
  errors: string[];
}

const UPDATE_SHEET_ALIASES = ["ATUALIZACOES", "ATUALIZACAO", "ATUALIZAÇÃO", "ATUALIZAR", "UPDATE"];

const BULK_UPDATE_FIELDS: BulkField[] = [
  {
    kind: "column",
    key: "nome_loterica",
    label: "Nome UL",
    aliases: ["NOME UL", "NOME LOTERICA", "NOME_LOTERICA", "nome_loterica"],
    rawAliases: ["NOME UL"],
  },
  {
    kind: "column",
    key: "ccto_oi",
    label: "CCTO OI",
    aliases: ["CCTO OI", "ccto_oi"],
    rawAliases: ["CCTO OI"],
  },
  {
    kind: "column",
    key: "ccto_oemp",
    label: "CCTO OEMP",
    aliases: ["CCTO OEMP", "ccto_oemp"],
    rawAliases: ["CCTO OEMP", "CIRCUITO OEMP"],
    rawTargetKey: "CCTO OEMP",
  },
  {
    kind: "column",
    key: "designacao_nova",
    label: "Designacao Nova",
    aliases: ["DESIGNACAO NOVA", "DESIGINACAO NOVA", "DESIGNAÇÃO NOVA", "designacao_nova"],
    rawAliases: ["DESIGNACAO NOVA", "DESIGINACAO NOVA"],
    rawTargetKey: "DESIGNACAO NOVA",
  },
  {
    kind: "column",
    key: "loopback_wan",
    label: "Loopback Principal",
    aliases: ["LOOPBACK PRINCIPAL", "loopback_wan"],
    rawAliases: ["LOOPBACK PRINCIPAL"],
  },
  {
    kind: "column",
    key: "loopback_lan",
    label: "Loopback Secundario",
    aliases: ["LOOPBACK SECUNDARIO", "LOOPBACK SECUNDÁRIO", "loopback_lan"],
    rawAliases: ["LOOPBACK SECUNDARIO", "LOOPBACK SECUNDÁRIO"],
    rawTargetKey: "LOOPBACK SECUNDARIO",
  },
  {
    kind: "column",
    key: "ip_wan",
    label: "IP WAN",
    aliases: ["IP WAN", "ip_wan"],
    rawAliases: ["IP WAN"],
  },
  {
    kind: "column",
    key: "ip_nat",
    label: "IP NAT",
    aliases: ["IP NAT", "ip_nat"],
    rawAliases: ["IP NAT"],
  },
  {
    kind: "column",
    key: "operadora",
    label: "Operadora",
    aliases: ["OPERADORA", "OPERADORA 4G", "operadora"],
    rawAliases: ["OPERADORA 4G", "OPERADORA"],
    rawTargetKey: "OPERADORA 4G",
  },
  {
    kind: "column",
    key: "endereco",
    label: "Endereco",
    aliases: ["ENDERECO", "ENDEREÇO", "endereco"],
    rawAliases: ["ENDERECO", "ENDEREÇO"],
    rawTargetKey: "ENDERECO",
  },
  {
    kind: "column",
    key: "contato",
    label: "Contato",
    aliases: ["CONTATO", "contato"],
    rawAliases: ["CONTATO"],
  },
  {
    kind: "column",
    key: "status",
    label: "Status UL",
    aliases: ["STATUS UL", "STATUS", "status"],
    rawAliases: ["STATUS UL", "STATUS"],
    rawTargetKey: "STATUS UL",
  },
  {
    kind: "column",
    key: "cidade",
    label: "Cidade",
    aliases: ["CIDADE", "MUNICIPIO", "MUNICÍPIO", "cidade"],
    rawAliases: ["MUNICIPIO", "MUNICÍPIO", "CIDADE"],
    rawTargetKey: "MUNICIPIO",
  },
  {
    kind: "column",
    key: "uf",
    label: "UF",
    aliases: ["UF", "uf"],
    rawAliases: ["UF"],
  },
  {
    kind: "raw",
    key: "REDE LAN",
    label: "Rede LAN",
    aliases: ["REDE LAN", "REDE_LAN"],
    rawTargetKey: "REDE LAN",
  },
  {
    kind: "raw",
    key: "IP SWITCH",
    label: "IP Switch",
    aliases: ["IP SWITCH", "LOOPBACK SWITCH"],
    rawTargetKey: "IP SWITCH",
  },
  {
    kind: "raw",
    key: "TFL",
    label: "TFL",
    aliases: ["TFL", "TFLS", "TFLS"],
    rawTargetKey: "TFL",
  },
  {
    kind: "raw",
    key: "TECNOLOGIA",
    label: "Tecnologia",
    aliases: ["TECNOLOGIA"],
    rawTargetKey: "TECNOLOGIA",
  },
  {
    kind: "raw",
    key: "MODELO ROTEADOR",
    label: "Modelo Roteador",
    aliases: ["MODELO ROTEADOR"],
    rawTargetKey: "MODELO ROTEADOR",
  },
];

const TEMPLATE_HEADERS = ["COD_UL", ...BULK_UPDATE_FIELDS.map((field) => field.label), "OBSERVACAO"];

const SAMPLE_UPDATE_ROW: Record<string, string> = {
  COD_UL: "21-000111-1",
  "Nome UL": "SAA AG. EXEMPLO",
  "CCTO OI": "219123456789",
  "CCTO OEMP": "CCTO-OEMP-0001",
  "Designacao Nova": "BHE6912964",
  "Loopback Principal": "10.10.10.1",
  "Loopback Secundario": "10.10.20.1",
  "IP WAN": "200.100.50.10",
  "IP NAT": "172.16.10.5",
  Operadora: "OI",
  Endereco: "Av. Exemplo, 1000 - Centro",
  Contato: "Fulano - (61) 99999-9999",
  "Status UL": "ATIVO",
  Cidade: "Brasilia",
  UF: "DF",
  "Rede LAN": "192.168.1.0/24",
  "IP Switch": "192.168.1.2",
  TFL: "TFL-123",
  Tecnologia: "FIBRA",
  "Modelo Roteador": "HPMSR920",
  OBSERVACAO: "Deixe em branco os campos que nao devem ser alterados.",
};

const INSTRUCTION_ROWS = [
  {
    Campo: "COD_UL",
    Regra: "Obrigatorio. Pode estar com ou sem mascara; o sistema normaliza antes de procurar.",
    Exemplo: "21-000111-1",
  },
  {
    Campo: "Demais colunas",
    Regra: "Preencha apenas os campos que deseja atualizar. Celulas em branco sao ignoradas.",
    Exemplo: "Se so mudou o CCTO OEMP, preencha apenas COD_UL e CCTO OEMP.",
  },
  {
    Campo: "Linhas repetidas",
    Regra: "Se a mesma UL aparecer em varias linhas, as alteracoes sao consolidadas na ordem da planilha.",
    Exemplo: "Linha 2 atualiza CCTO OI e linha 3 atualiza Loopback.",
  },
  {
    Campo: "Campos extras",
    Regra: "O modelo inclui campos principais e alguns extras de raw_data, como Rede LAN e Tecnologia.",
    Exemplo: "Pode preencher Tecnologia sem mexer nos CCTOs.",
  },
];

const EDITABLE_COLUMN_KEYS = new Set<EditableColumnKey>(
  BULK_UPDATE_FIELDS.filter((field): field is BulkColumnField => field.kind === "column").map((field) => field.key),
);

const normalizeHeaderKey = (value: unknown) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "");

const isBlank = (value: unknown) => value === null || value === undefined || String(value).trim() === "";

const asTrimmedText = (value: unknown) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text : null;
};

const toRawObject = (value: unknown) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return { ...(value as Record<string, unknown>) };
  }
  return {} as Record<string, unknown>;
};

const cloneRow = (row: LotericaRow): LotericaRow => ({
  ...row,
  raw_data: toRawObject(row.raw_data),
});

const buildRowLookup = (row: Record<string, unknown>) => {
  const normalized = new Map<string, { key: string; value: unknown }>();

  for (const [key, value] of Object.entries(row)) {
    const normalizedKey = normalizeHeaderKey(key);
    if (!normalizedKey || normalized.has(normalizedKey)) continue;
    normalized.set(normalizedKey, { key, value });
  }

  return normalized;
};

const getFirstPresentCell = (row: Record<string, unknown>, aliases: string[]) => {
  const normalized = buildRowLookup(row);

  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(row, alias)) {
      return row[alias];
    }

    const hit = normalized.get(normalizeHeaderKey(alias));
    if (hit) return hit.value;
  }

  return undefined;
};

const getProvidedText = (row: Record<string, unknown>, aliases: string[]) => {
  const rawValue = getFirstPresentCell(row, aliases);
  return isBlank(rawValue) ? null : asTrimmedText(rawValue);
};

const findSheetName = (sheetNames: string[]) => {
  const normalizedAliases = new Set(UPDATE_SHEET_ALIASES.map((alias) => normalizeHeaderKey(alias)));
  return (
    sheetNames.find((sheetName) => normalizedAliases.has(normalizeHeaderKey(sheetName))) ||
    sheetNames[0] ||
    ""
  );
};

const sameTextValue = (current: unknown, next: string | null) => {
  return asTrimmedText(current) === (next ?? null);
};

const findRawDataKey = (rawData: Record<string, unknown>, aliases: string[], fallback: string) => {
  const normalizedExisting = new Map<string, string>();

  Object.keys(rawData).forEach((key) => {
    const normalizedKey = normalizeHeaderKey(key);
    if (!normalizedKey || normalizedExisting.has(normalizedKey)) return;
    normalizedExisting.set(normalizedKey, key);
  });

  for (const alias of aliases) {
    const existing = normalizedExisting.get(normalizeHeaderKey(alias));
    if (existing) return existing;
  }

  return fallback;
};

const applyRawFieldValue = (
  workingRow: LotericaRow,
  originalRow: LotericaRow,
  item: { changes: LotericaUpdate; beforeChanges: Record<string, unknown>; changedFields: Set<string> },
  aliases: string[],
  fallbackKey: string,
  value: string,
) => {
  const currentRawData = toRawObject(workingRow.raw_data);
  const targetKey = findRawDataKey(currentRawData, aliases, fallbackKey);
  const currentValue = currentRawData[targetKey];

  if (sameTextValue(currentValue, value)) return false;

  const nextRawData = { ...currentRawData, [targetKey]: value };
  workingRow.raw_data = nextRawData;
  item.changes.raw_data = nextRawData;

  if (!Object.prototype.hasOwnProperty.call(item.beforeChanges, "raw_data")) {
    item.beforeChanges.raw_data = originalRow.raw_data ?? null;
  }

  item.changedFields.add(`raw_data.${targetKey}`);
  return true;
};

export const getLotericaBulkUpdateTemplateRows = () => ({
  updates: [
    TEMPLATE_HEADERS.reduce<Record<string, string>>((acc, header) => {
      acc[header] = SAMPLE_UPDATE_ROW[header] || "";
      return acc;
    }, {}),
  ],
  instructions: INSTRUCTION_ROWS,
});

export async function downloadLotericaBulkUpdateTemplate() {
  const templateRows = getLotericaBulkUpdateTemplateRows();
  const workbook = jsonToWorkbook([
    { name: "Atualizacoes", data: templateRows.updates },
    { name: "Instrucoes", data: templateRows.instructions },
  ]);

  const updatesSheet = workbook.getWorksheet("Atualizacoes");
  if (updatesSheet) {
    updatesSheet.columns.forEach((column) => {
      column.width = column.header === "OBSERVACAO" ? 52 : 24;
    });
  }

  const instructionsSheet = workbook.getWorksheet("Instrucoes");
  if (instructionsSheet) {
    instructionsSheet.columns.forEach((column) => {
      column.width = column.header === "Regra" ? 72 : 28;
    });
  }

  await writeFile(workbook, "modelo_atualizacao_lotericas.xlsx");
}

export async function readLotericaBulkUpdateFile(file: File): Promise<ParsedLotericaBulkUpdateFile> {
  const extension = String(file.name.split(".").pop() || "").toLowerCase();

  if (!["xlsx", "xlsm"].includes(extension)) {
    throw new Error("Formato nao suportado para atualizacao em massa. Use um arquivo .xlsx ou .xlsm.");
  }

  const fileData = await file.arrayBuffer();
  const workbook = await readExcel(fileData, { type: "array", cellDates: true });
  const sheetName = findSheetName(workbook.SheetNames);

  if (!sheetName) {
    throw new Error("Nao foi encontrada nenhuma aba valida no arquivo enviado.");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = sheetToJson<Record<string, unknown>>(sheet, { defval: "", raw: true });

  if (!rows.length) {
    throw new Error(`A aba "${sheetName}" nao possui linhas de dados para atualizar.`);
  }

  return {
    rows,
    sheetName,
    workbookSheets: workbook.SheetNames,
  };
}

export const extractLotericaBulkUpdateCodes = (rows: Record<string, unknown>[]) => {
  const result = new Set<string>();

  rows.forEach((row) => {
    const rawCode = getFirstPresentCell(row, ["COD_UL", "CODIGO UL", "CODIGO DA LOTERICA_", "cod_ul"]);
    const codUl = normalizeCodUlTerm(rawCode);
    if (!codUl) return;
    result.add(codUl);
  });

  return [...result].sort((a, b) => a.localeCompare(b, "pt-BR"));
};

export const buildLotericaBulkUpdatePlan = (
  sourceRows: Record<string, unknown>[],
  existingRows: LotericaRow[],
): LotericaBulkUpdatePlan => {
  const originalByCode = new Map<string, LotericaRow>();
  const workingByCode = new Map<string, LotericaRow>();
  const itemsByCode = new Map<
    string,
    {
      codUl: string;
      sourceRowNumbers: number[];
      changes: LotericaUpdate;
      beforeChanges: Record<string, unknown>;
      changedFields: Set<string>;
      hasActionableData: boolean;
    }
  >();

  existingRows.forEach((row) => {
    const code = normalizeCodUlTerm(row.cod_ul);
    if (!code) return;
    originalByCode.set(code, cloneRow(row));
    workingByCode.set(code, cloneRow(row));
  });

  const invalidRows: Array<{ rowNumber: number; reason: string }> = [];
  const notFoundCodes = new Set<string>();
  const rowsWithoutActionableData = new Set<number>();
  const rowsWithCodUl = new Set<number>();

  sourceRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const rawCode = getFirstPresentCell(row, ["COD_UL", "CODIGO UL", "CODIGO DA LOTERICA_", "cod_ul"]);
    const codUl = normalizeCodUlTerm(rawCode);

    if (!codUl) {
      invalidRows.push({ rowNumber, reason: "COD_UL ausente ou invalido." });
      return;
    }

    rowsWithCodUl.add(rowNumber);

    const originalRow = originalByCode.get(codUl);
    const workingRow = workingByCode.get(codUl);

    if (!originalRow || !workingRow) {
      notFoundCodes.add(codUl);
      return;
    }

    const draft =
      itemsByCode.get(codUl) ||
      {
        codUl,
        sourceRowNumbers: [],
        changes: {},
        beforeChanges: {},
        changedFields: new Set<string>(),
        hasActionableData: false,
      };

    draft.sourceRowNumbers.push(rowNumber);

    let rowProvidedField = false;

    for (const field of BULK_UPDATE_FIELDS) {
      const providedValue = getProvidedText(row, field.aliases);
      if (!providedValue) continue;

      rowProvidedField = true;
      draft.hasActionableData = true;

      if (field.kind === "column") {
        if (!sameTextValue(workingRow[field.key], providedValue)) {
          if (!Object.prototype.hasOwnProperty.call(draft.beforeChanges, field.key)) {
            draft.beforeChanges[field.key] = originalRow[field.key] ?? null;
          }

          draft.changes[field.key] = providedValue;
          draft.changedFields.add(field.key);
          workingRow[field.key] = providedValue as never;
        }

        if (field.rawAliases?.length) {
          applyRawFieldValue(
            workingRow,
            originalRow,
            draft,
            field.rawAliases,
            field.rawTargetKey || field.rawAliases[0],
            providedValue,
          );
        }

        continue;
      }

      applyRawFieldValue(
        workingRow,
        originalRow,
        draft,
        field.aliases,
        field.rawTargetKey || field.key,
        providedValue,
      );
    }

    if (!rowProvidedField) {
      rowsWithoutActionableData.add(rowNumber);
      return;
    }

    itemsByCode.set(codUl, draft);
  });

  const items = [...itemsByCode.values()]
    .filter((item) => item.changedFields.size > 0)
    .map<LotericaBulkUpdatePlanItem>((item) => ({
      codUl: item.codUl,
      sourceRowNumbers: item.sourceRowNumbers,
      changes: item.changes,
      beforeChanges: item.beforeChanges,
      changedFields: [...item.changedFields].sort((a, b) => a.localeCompare(b, "pt-BR")),
    }));

  const preparedCodes = new Set(items.map((item) => item.codUl));
  const actionableCodes = new Set(
    [...itemsByCode.values()].filter((item) => item.hasActionableData).map((item) => item.codUl),
  );
  const unchangedCodes = [...actionableCodes].filter((code) => !preparedCodes.has(code)).sort((a, b) => a.localeCompare(b, "pt-BR"));

  return {
    totalRows: sourceRows.length,
    rowsWithCodUl: rowsWithCodUl.size,
    rowsWithoutActionableData: rowsWithoutActionableData.size,
    invalidRows,
    notFoundCodes: [...notFoundCodes].sort((a, b) => a.localeCompare(b, "pt-BR")),
    unchangedCodes,
    items,
  };
};

export const formatLotericaBulkUpdateSummary = (summary: LotericaBulkUpdateApplySummary) => {
  const lines = [
    summary.mode === "direct"
      ? "Atualizacao em massa concluida."
      : "Atualizacao em massa enviada para aprovacao.",
    `Linhas lidas: ${summary.totalRows}.`,
    `Linhas com COD_UL: ${summary.rowsWithCodUl}.`,
    `Linhas sem campos para atualizar: ${summary.rowsWithoutActionableData}.`,
    `ULs preparadas: ${summary.prepared}.`,
    summary.mode === "direct"
      ? `ULs atualizadas com sucesso: ${summary.applied}.`
      : `Solicitacoes criadas com sucesso: ${summary.applied}.`,
    `ULs sem alteracao efetiva: ${summary.unchanged}.`,
    `ULs nao encontradas: ${summary.notFound}.`,
    `Linhas invalidas: ${summary.invalidRows}.`,
    summary.errors.length ? `Erros: ${summary.errors.length}.` : "",
  ];

  return lines.filter(Boolean).join("\n");
};

export const getLotericaBulkUpdateFieldLabels = () => TEMPLATE_HEADERS;

export const getEditableColumnKeys = () => [...EDITABLE_COLUMN_KEYS];
