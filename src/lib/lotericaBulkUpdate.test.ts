import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  buildLotericaBulkUpdatePlan,
  extractLotericaBulkUpdateCodes,
  getLotericaBulkUpdateTemplateRows,
} from "@/lib/lotericaBulkUpdate";

type LotericaRow = Database["public"]["Tables"]["lotericas"]["Row"];

const buildRow = (overrides: Partial<LotericaRow> = {}): LotericaRow => ({
  cod_ul: "21-000111-1",
  nome_loterica: "UL Exemplo",
  ccto_oi: "219000000001",
  ccto_oemp: "OEMP-OLD",
  designacao_nova: "BHE0001",
  operadora: "OI",
  ip_nat: "172.16.0.10",
  ip_wan: "200.10.10.10",
  loopback_wan: "10.0.0.1",
  loopback_lan: "10.0.1.1",
  endereco: "Rua A, 10",
  contato: "Contato Antigo",
  status: "ATIVO",
  cidade: "Brasilia",
  uf: "DF",
  updated_at: "2026-03-17T12:00:00.000Z",
  updated_by: "user-1",
  raw_data: {
    "CCTO OI": "219000000001",
    "CCTO OEMP": "OEMP-OLD",
    "LOOPBACK PRINCIPAL": "10.0.0.1",
    "LOOPBACK SECUNDARIO": "10.0.1.1",
    CONTATO: "Contato Antigo",
  },
  ...overrides,
});

describe("lotericaBulkUpdate", () => {
  it("updates apenas os campos preenchidos e preserva o restante", () => {
    const plan = buildLotericaBulkUpdatePlan(
      [
        {
          COD_UL: "21-000111-1",
          "CCTO OEMP": "OEMP-NOVO",
        },
      ],
      [buildRow()],
    );

    expect(plan.items).toHaveLength(1);
    expect(plan.notFoundCodes).toEqual([]);
    expect(plan.unchangedCodes).toEqual([]);

    const [item] = plan.items;
    expect(item.codUl).toBe("21-000111-1");
    expect(item.changes.ccto_oemp).toBe("OEMP-NOVO");
    expect(item.changes.ccto_oi).toBeUndefined();
    expect((item.changes.raw_data as Record<string, unknown>)["CCTO OEMP"]).toBe("OEMP-NOVO");
    expect(item.beforeChanges.ccto_oemp).toBe("OEMP-OLD");
  });

  it("consolida linhas repetidas da mesma UL e ignora colunas vazias", () => {
    const plan = buildLotericaBulkUpdatePlan(
      [
        {
          COD_UL: "21-000111-1",
          "CCTO OI": "219000000999",
          "CCTO OEMP": "",
        },
        {
          COD_UL: "210001111",
          "Loopback Principal": "10.9.9.9",
        },
      ],
      [buildRow()],
    );

    expect(plan.items).toHaveLength(1);

    const [item] = plan.items;
    expect(item.sourceRowNumbers).toEqual([2, 3]);
    expect(item.changes.ccto_oi).toBe("219000000999");
    expect(item.changes.loopback_wan).toBe("10.9.9.9");
    expect(item.changes.ccto_oemp).toBeUndefined();
    expect(item.changedFields).toEqual([
      "ccto_oi",
      "loopback_wan",
      "raw_data.CCTO OI",
      "raw_data.LOOPBACK PRINCIPAL",
    ]);
  });

  it("extrai os codigos da planilha e expõe um modelo com COD_UL", () => {
    expect(
      extractLotericaBulkUpdateCodes([
        { COD_UL: "210001111" },
        { cod_ul: "21-000222-2" },
        { COD_UL: "" },
      ]),
    ).toEqual(["21-000111-1", "21-000222-2"]);

    const template = getLotericaBulkUpdateTemplateRows();
    expect(template.updates).toHaveLength(1);
    expect(Object.keys(template.updates[0])).toContain("COD_UL");
    expect(template.instructions.length).toBeGreaterThan(0);
  });
});
