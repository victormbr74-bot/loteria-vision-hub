import { useId } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type MainField = {
  label: string;
  mono?: boolean;
  key?: string;
  rawKeys?: string[];
  multiline?: boolean;
  fullWidth?: boolean;
};

const FIELDS: MainField[] = [
  { key: "nome_loterica", label: "Nome" },
  { key: "ccto_oi", label: "CCTO OI" },
  { label: "Circuito Meraki", rawKeys: ["CIRCUITO MERAKI", "CIRCUITOS MERAKI", "MERAKI"] },
  { key: "designacao_nova", label: "Designa\u00E7\u00E3o Nova" },
  { key: "ccto_oemp", label: "CCTO OEMP" },
  { key: "operadora", label: "Operadora" },
  { key: "ip_nat", label: "IP NAT", mono: true },
  { key: "ip_wan", label: "IP WAN", mono: true },
  { key: "loopback_wan", label: "Loopback Principal", mono: true },
  { key: "loopback_lan", label: "Loopback Secund\u00E1rio", mono: true },
  { key: "endereco", label: "Endere\u00E7o", multiline: true, fullWidth: true },
  { key: "contato", label: "Contato", multiline: true, fullWidth: true },
  { key: "status", label: "Status" },
  { key: "cidade", label: "Cidade" },
  { key: "uf", label: "UF" },
];

const EXTRA_FIELDS: Array<{ label: string; keys: string[]; mono?: boolean }> = [
  { label: "Rede LAN", keys: ["REDE LAN"], mono: true },
  { label: "IP Switch", keys: ["IP SWITCH", "LOOPBACK SWITCH"], mono: true },
  { label: "TFL", keys: ["TFL", "TFLs"], mono: true },
  { label: "Empresa OEMP", keys: ["EMPRESA OEMP"] },
  { label: "Tipo UL", keys: ["TIPO LOTERICA", "TIPO UL"] },
  { label: "Per\u00EDmetro", keys: ["PERIMETRO", "PER\u00CDMETRO"] },
  { label: "Tecnologia", keys: ["TECNOLOGIA"] },
  { label: "Modelo Roteador", keys: ["MODELO ROTEADOR"] },
  { label: "SIM Card 4G", keys: ["SIM CARD 4G"], mono: true },
  { label: "Owner", keys: ["OWNER"] },
  { label: "Resp. Backup", keys: ["RESP BACKUP"] },
  { label: "Regi\u00E3o", keys: ["REGIAO", "REGI\u00C3O"] },
  { label: "CEP", keys: ["CEP"], mono: true },
  { label: "Migra\u00E7\u00E3o", keys: ["MIGRACAO", "MIGRA\u00C7\u00C3O"] },
  { label: "Homologado", keys: ["HOMOLOGADO"] },
];

type ConsultaForm = {
  nome_loterica?: string | null;
  ccto_oi?: string | null;
  designacao_nova?: string | null;
  ccto_oemp?: string | null;
  operadora?: string | null;
  ip_nat?: string | null;
  ip_wan?: string | null;
  loopback_wan?: string | null;
  loopback_lan?: string | null;
  endereco?: string | null;
  contato?: string | null;
  status?: string | null;
  cidade?: string | null;
  uf?: string | null;
  raw_data?: Record<string, unknown> | null;
  [key: string]: unknown;
};

interface ConsultaTabProps {
  form: ConsultaForm;
  setForm: (form: ConsultaForm) => void;
}

const ConsultaTab = ({ form, setForm }: ConsultaTabProps) => {
  const fieldPrefix = useId();
  const raw = form?.raw_data && typeof form.raw_data === "object" ? form.raw_data : {};

  const getRawValue = (keys: string[]) => {
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(raw, k)) return raw[k];
    }
    return undefined;
  };

  const setRawValue = (keys: string[], value: string) => {
    const current = form?.raw_data && typeof form.raw_data === "object" ? form.raw_data : {};
    const next: Record<string, unknown> = { ...current };
    const targetKey = keys.find((k) => Object.prototype.hasOwnProperty.call(current, k)) || keys[0];
    next[targetKey] = value;
    setForm({ ...form, raw_data: next });
  };

  const getFieldValue = (field: MainField) => {
    if (field.key) return form?.[field.key] || "";
    return String(getRawValue(field.rawKeys || []) ?? "");
  };

  const setFieldValue = (field: MainField, value: string) => {
    if (field.key) {
      setForm({ ...form, [field.key]: value });
      return;
    }
    setRawValue(field.rawKeys || [], value);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{"Dados Edit\u00E1veis"}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {FIELDS.map((f) => {
              const fieldId = `${fieldPrefix}-${f.key || f.label}`;
              return (
                <div key={f.key || f.label} className={`space-y-1.5 ${f.fullWidth ? "md:col-span-2" : ""}`}>
                  <Label htmlFor={fieldId} className="text-xs text-muted-foreground">{f.label}</Label>
                  {f.multiline ? (
                    <Textarea
                      id={fieldId}
                      className={`${f.mono ? "font-mono text-xs " : ""}min-h-[96px] resize-y`}
                      value={getFieldValue(f)}
                      onChange={(e) => setFieldValue(f, e.target.value)}
                    />
                  ) : (
                    <Input
                      id={fieldId}
                      className={f.mono ? "font-mono text-xs" : ""}
                      value={getFieldValue(f)}
                      onChange={(e) => setFieldValue(f, e.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados Adicionais</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {EXTRA_FIELDS.map((f) => {
              const fieldId = `${fieldPrefix}-${f.label}`;
              return (
                <div key={f.label} className="space-y-1.5">
                  <Label htmlFor={fieldId} className="text-xs text-muted-foreground">{f.label}</Label>
                  <Input
                    id={fieldId}
                    className={f.mono ? "font-mono text-xs" : ""}
                    value={String(getRawValue(f.keys) ?? "")}
                    placeholder="-"
                    onChange={(e) => setRawValue(f.keys, e.target.value)}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ConsultaTab;
